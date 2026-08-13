"""Custom Haystack Tracer for capturing pipeline execution events.

This tracer implements Haystack's Tracer interface to record pipeline execution
traces to Elasticsearch. It tracks component execution flow and step-level details.

The tracer is designed to be set globally via haystack.tracing.enable_tracing(),
but each request context can have its own ExecutionContext with unique pipeline
and organization details. This allows a single tracer instance to handle multiple
concurrent requests with different metadata.

Reference: https://docs.haystack.deepset.ai/docs/tracing (v2.22)
"""

import asyncio
import contextlib
import contextvars
import json
import time
from collections.abc import Iterator
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any
from uuid import uuid4

import anyio  # noqa: F401
from haystack.tracing import Span, Tracer
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions import (
    ExecutionContext,
    ExecutionRecorder,
    ExecutionStatus,
    ExecutionStepStatus,
)
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import KeyNamespace, RedisManager

from app.core.config import settings
from app.execution import InterruptController, InterruptException
from app.observability.component_registry import get_description
from app.observability.component_timing_buffer import ComponentTimingBuffer
from app.observability.context import (
    execution_context_var as _execution_context,
)
from app.observability.context import (
    interruption_enabled_var as _interruption_enabled,
)
from app.observability.context import (
    reset_llm_metrics,
    restore_llm_metrics,
)
from app.observability.execution_lifecycle import execution_context  # noqa: F401
from app.observability.snapshots import SnapshotCoordinator
from app.observability.span import ExecutionSpan
from app.observability.span_recording import (
    SpanRecordingCoordinator,
    SpanRecordingInfo,
)
from app.observability.step_buffer import ExecutionStepBuffer
from app.runtime.execution_recording import (
    create_execution_recorder as _create_execution_recorder,
)
from app.runtime.redis_runtime import build_key_builder
from app.services.feature_flag_service import (
    feature_flag_service,  # noqa: F401
    use_relational_db,
)

if TYPE_CHECKING:
    from app.managers.snapshot_manager import SnapshotManager

logger = setup_logging()


async def create_execution_recorder(
    context: ExecutionContext,
    *,
    data_client: DataServiceClient | None = None,
):
    """Create a recorder while preserving the local ES test seam."""
    if await use_relational_db():
        return await _create_execution_recorder(context, data_client=data_client)
    return ExecutionRecorder(context, data_client=data_client)


# Safety cap on the number of errored-step entries tracked per execution.
# Prevents unbounded dict growth when a pipeline produces many errors.
MAX_ERRORED_STEPS_ENTRIES = 500
MAX_TERMINAL_STATUS_ENTRIES = 5000
_current_span: contextvars.ContextVar[Span | None] = contextvars.ContextVar(
    "current_execution_span", default=None
)

ENHANCED_CLAIM_TIMING_COMPONENTS = {
    "claim_retriever",
    "claim_formatter",
    "denial_synthesizer",
    "clinical_evidence_orchestrator",
    "hopi_agent",
    "pe_agent",
    "dap_agent",
    "orders_agent",
    "cn_agent",
    "evidence_merger",
    "coverage_analysis",
    "icd10_analysis",
    "service_line_orchestrator",
    "service_line_agent",
    "downstream_adapter",
    "final_recommendations_agent",
    "update_837_agent",
    "rec_to_frontend_agent",
    "code_search_validation",
    "frontend_transform",
    "kpi_calculator",
    "save_processed_claim",
}

LLM_TIMING_COMPONENTS = {
    "denial_synthesizer",
    "clinical_evidence_orchestrator",
    "hopi_agent",
    "pe_agent",
    "dap_agent",
    "orders_agent",
    "cn_agent",
    "coverage_analysis",
    "service_line_orchestrator",
    "service_line_agent",
    "final_recommendations_agent",
    "update_837_agent",
    "rec_to_frontend_agent",
    "code_search_validation",
}


def _should_record_timing_component(component_name: str) -> bool:
    """Return whether timing docs should be persisted for this component name."""
    return (
        component_name in ENHANCED_CLAIM_TIMING_COMPONENTS
        or component_name.startswith("service_line_agent.")
        or component_name.startswith("coverage_analysis.")
    )


def _find_interrupt_in_chain(exc: BaseException | None) -> "InterruptException | None":
    """Walk the full exception chain to find an InterruptException, if any.

    Args:
        exc: The exception to inspect, including __cause__ and __context__ links.

    Returns:
        The first InterruptException found in the chain, or None.

    """
    seen: set[int] = set()
    current: BaseException | None = exc
    while current is not None:
        if id(current) in seen:
            break
        seen.add(id(current))
        if isinstance(current, InterruptException):
            return current
        current = current.__cause__ or current.__context__
    return None


class HaystackExecutionTracer(Tracer):
    """Custom Haystack Tracer that records pipeline execution to Elasticsearch.

    This tracer is designed to be set globally via haystack.tracing.enable_tracing(),
    allowing a single instance to handle all component tracing. Request-specific
    context (organization_id, pipeline_name, etc.) is stored in a context variable,
    allowing concurrent requests to maintain separate execution metadata.

    Usage:
        # At application startup (or per-request)
        tracer = HaystackExecutionTracer()
        from haystack import tracing
        tracing.enable_tracing(tracer)

        # In endpoint
        context = ExecutionContext(
            organization_id="org-123",
            pipeline_name="process_claim",
            execution_id=request.execution_id,
        )
        async with set_execution_context(context):
            result = await pipeline.run_async(...)
            # Tracer automatically uses context for recording
    """

    def __init__(
        self,
        interrupt_controller: InterruptController | None = None,
        redis_client: RedisManager | None = None,
        snapshot_manager: SnapshotManager | None = None,
    ) -> None:
        """Initialize the execution tracer (should be called once at startup).

        Args:
            interrupt_controller: Optional InterruptController for checking
                interrupt signals. If provided, the tracer will check for
                interrupts before each component execution.
            redis_client: Optional Redis manager used for step buffering and
                execution running-state keys.
            snapshot_manager: Optional SnapshotManager for persisting pipeline
                snapshots when an interrupt or error occurs.

        """
        super().__init__()
        self._interrupt_controller = interrupt_controller
        self._redis_client = redis_client
        self._snapshot_manager = snapshot_manager
        self._last_execution_update: dict[str, float] = {}
        self._last_execution_nodes_passed: dict[str, int] = {}
        self._pending_execution_updates: dict[str, dict[str, Any]] = {}
        self._execution_summaries: dict[str, dict[str, Any]] = {}
        self._final_status_hints: dict[str, ExecutionStatus] = {}
        self._step_flush_locks: dict[str, asyncio.Lock] = {}
        self._execution_update_locks: dict[str, asyncio.Lock] = {}
        # Tracks executions for which a snapshot save has already been scheduled.
        # Keyed by execution_id to prevent duplicate saves across async task
        # boundaries (ContextVar-based dedup fails when spans run in separate
        # asyncio tasks — child tasks get a copy of the context, so mutations
        # in the component task are invisible to the parent pipeline task).
        self._interrupt_snapshot_scheduled: set[str] = set()
        # Tracks the last terminal status persisted for each execution so late
        # asynchronous step updates cannot regress the execution state.
        self._terminal_status_sent: dict[str, str] = {}
        key_builder = build_key_builder()
        self._pipeline_running_namespace: KeyNamespace = key_builder.ns(
            "pipeline-running", version=1
        )
        self._step_buffer_namespace: KeyNamespace = key_builder.ns(
            "execution-steps-buffer", version=1
        )
        self._component_timing_buffer_namespace: KeyNamespace = key_builder.ns(
            "component-timings-buffer", version=1
        )
        self._step_buffer = ExecutionStepBuffer(
            redis_client=self._redis_client,
            pipeline_running_namespace=self._pipeline_running_namespace,
            step_buffer_namespace=self._step_buffer_namespace,
            max_errored_steps_entries=MAX_ERRORED_STEPS_ENTRIES,
        )
        self._step_counters = self._step_buffer.step_counters
        self._last_step_flush = self._step_buffer.last_step_flush
        self._errored_steps_by_execution = self._step_buffer.errored_steps_by_execution
        self._pending_record_tasks_by_execution = (
            self._step_buffer.pending_record_tasks_by_execution
        )
        # Shared HTTP client for all execution recording calls.
        # Avoids creating a new DataServiceClient (httpx.AsyncClient pool)
        # per component span — ~25 unclosed pools per claim otherwise.
        self._data_client = DataServiceClient()
        self._component_timing_buffer = ComponentTimingBuffer(
            redis_client=self._redis_client,
            data_client=self._data_client,
            timing_buffer_namespace=self._component_timing_buffer_namespace,
        )

        # Auto-initialize snapshot manager from the shared data client when
        # none was injected. Lazy import avoids a circular-import between this
        # module and app.managers.snapshot_manager.
        if self._snapshot_manager is None:
            from app.managers.snapshot_manager import SnapshotManager

            self._snapshot_manager = SnapshotManager(data_client=self._data_client)
        self._snapshot_coordinator = SnapshotCoordinator(self._snapshot_manager)

    def clear_error_tracking(self, execution_id: str | None) -> None:
        """Clear cached errored step IDs for an execution.

        Also enforces a safety cap: if the dict has grown beyond
        ``MAX_ERRORED_STEPS_ENTRIES`` (e.g. because ``execution_context``
        was bypassed), evict the oldest entries.
        """
        if execution_id:
            self._step_buffer.clear_execution(execution_id)
            self._last_execution_update.pop(execution_id, None)
            self._last_execution_nodes_passed.pop(execution_id, None)
            self._pending_execution_updates.pop(execution_id, None)
            self._execution_summaries.pop(execution_id, None)
            self._final_status_hints.pop(execution_id, None)
            self._step_flush_locks.pop(execution_id, None)
            self._execution_update_locks.pop(execution_id, None)
            self._interrupt_snapshot_scheduled.discard(execution_id)
            self._component_timing_buffer.clear_execution(execution_id)

    def set_final_status_hint(
        self, execution_id: str | None, status: ExecutionStatus
    ) -> None:
        """Store a final terminal-status hint without persisting it mid-run."""
        if execution_id:
            self._final_status_hints[execution_id] = status

    def get_final_status_hint(self, execution_id: str | None) -> ExecutionStatus | None:
        """Return any stored final terminal-status hint for this execution."""
        if not execution_id:
            return None
        return self._final_status_hints.get(execution_id)

    def _track_recording_task(self, execution_id: str, task: asyncio.Task) -> None:
        """Track in-flight async recording task for an execution."""
        self._step_buffer.track_recording_task(execution_id, task)

    async def _drain_pending_recording_tasks(
        self, execution_id: str, timeout_seconds: float = 5.0
    ) -> None:
        """Wait for in-flight step recording tasks before final flush."""
        await self._step_buffer.drain_pending_recording_tasks(
            execution_id, timeout_seconds
        )

    def _running_key(self, organization_id: str) -> str:
        """Redis key for per-organization running execution state."""
        return self._step_buffer.running_key(organization_id)

    def _step_buffer_key(self, execution_id: str) -> str:
        """Redis key used to buffer execution step payloads."""
        return self._step_buffer.step_buffer_key(execution_id)

    def _step_flush_lock(self, execution_id: str) -> asyncio.Lock:
        """Return the per-execution lock for buffered step flushes."""
        return self._step_flush_locks.setdefault(execution_id, asyncio.Lock())

    def _execution_update_lock(self, execution_id: str) -> asyncio.Lock:
        """Return the per-execution lock for execution document updates."""
        return self._execution_update_locks.setdefault(execution_id, asyncio.Lock())

    async def _set_running_state(self, context: ExecutionContext) -> None:
        """Set running-state key in Redis for executor gating checks."""
        await self._step_buffer.set_running_state(context)

    async def _clear_running_state(self, context: ExecutionContext) -> None:
        """Clear running-state key in Redis once execution completes."""
        await self._step_buffer.clear_running_state(context)

    async def _buffer_step(
        self, execution_id: str, step_payload: dict[str, Any]
    ) -> None:
        """Append a step payload to Redis for batched persistence."""
        # Use the same lock as flushing. Without this, a step appended after a
        # flush reads the Redis list but before it deletes that list is lost.
        async with self._step_flush_lock(execution_id):
            await self._step_buffer.buffer_step(execution_id, step_payload)

    async def _queue_execution_update(
        self,
        execution_recorder: ExecutionRecorder,
        execution_id: str,
        *,
        force: bool = False,
        **update_kwargs: Any,
    ) -> bool:
        """Merge and flush execution document updates when thresholds allow."""
        if not execution_id:
            return False

        async with self._execution_update_lock(execution_id):
            pending = self._pending_execution_updates.get(execution_id, {}).copy()
            for key, value in update_kwargs.items():
                if value is None:
                    continue
                if key == "nodes_passed":
                    value = max(
                        int(value),
                        int(pending.get(key, 0)),
                        self._last_execution_nodes_passed.get(execution_id, 0),
                    )
                elif key == "errors":
                    value = self._merge_execution_errors(
                        execution_id,
                        pending.get(key),
                        value,
                    )
                pending[key] = value

            if not pending:
                return False
            self._execution_summaries[execution_id] = {
                **self._execution_summaries.get(execution_id, {}),
                **pending,
            }

            status = pending.get("status")
            status_value = (
                status.value if isinstance(status, ExecutionStatus) else status
            )
            if status_value and await self._is_blocked_by_pending_interrupt(
                execution_id,
                str(status_value),
            ):
                logger.info(
                    "Ignoring execution status update while interrupt is requested",
                    extra={
                        "execution_id": execution_id,
                        "requested_status": status_value,
                    },
                )
                pending.pop("status", None)
                status_value = None
            if status_value and not self._is_status_transition_allowed(
                execution_id,
                str(status_value),
            ):
                logger.warning(
                    "Ignoring invalid execution status transition",
                    extra={
                        "execution_id": execution_id,
                        "current_status": self._terminal_status_sent.get(execution_id),
                        "requested_status": status_value,
                    },
                )
                pending.pop("status", None)
                status_value = None
            is_terminal = status_value in {
                ExecutionStatus.SUCCESS.value,
                ExecutionStatus.FAILED.value,
                ExecutionStatus.SKIPPED.value,
                ExecutionStatus.PARTIAL_SUCCESS.value,
                ExecutionStatus.INTERRUPTED.value,
                ExecutionStatus.INTERRUPT_REQUESTED.value,
            }
            now = time.monotonic()
            last_update = self._last_execution_update.get(execution_id)
            last_nodes = self._last_execution_nodes_passed.get(execution_id, 0)
            nodes_passed = int(pending.get("nodes_passed", last_nodes))
            should_flush = (
                force
                or is_terminal
                or last_update is None
                or now - last_update >= settings.EXECUTION_UPDATE_MIN_INTERVAL_SECONDS
                or nodes_passed - last_nodes >= settings.EXECUTION_UPDATE_MIN_NODE_DELTA
            )

            self._pending_execution_updates[execution_id] = pending
            if not should_flush:
                return False

            if not pending:
                return False

            await execution_recorder.update_execution(**pending)
            self._last_execution_update[execution_id] = now
            self._last_execution_nodes_passed[execution_id] = nodes_passed
            self._pending_execution_updates.pop(execution_id, None)
            if is_terminal:
                self._remember_terminal_status(execution_id, str(status_value))
            return True

    async def _flush_step_buffer(
        self,
        execution_recorder: ExecutionRecorder,
        execution_id: str,
        *,
        update_execution_doc: bool = True,
    ) -> None:
        """Flush all buffered step payloads from Redis to Elasticsearch."""
        if not self._redis_client:
            return
        async with self._step_flush_lock(execution_id):
            key = self._step_buffer_key(execution_id)
            serialized_steps = await self._redis_client.client.lrange(key, 0, -1)
            if not serialized_steps:
                return
            steps: list[dict[str, Any]] = []
            for step_json in serialized_steps:
                try:
                    step = json.loads(step_json)
                except Exception as exc:
                    logger.warning(
                        "Dropping malformed buffered execution step payload",
                        extra={"execution_id": execution_id, "error": str(exc)},
                    )
                    continue

                if step.get("execution_id") != execution_id:
                    logger.warning(
                        "Dropping buffered step with mismatched execution_id",
                        extra={
                            "execution_id": execution_id,
                            "step_execution_id": step.get("execution_id"),
                            "step_uuid": step.get("step_uuid"),
                        },
                    )
                    continue

                if step.get("status") == "started":
                    logger.warning(
                        "Dropping non-terminal buffered step status",
                        extra={
                            "execution_id": execution_id,
                            "step_uuid": step.get("step_uuid"),
                            "status": step.get("status"),
                        },
                    )
                    continue

                steps.append(step)

            if not steps:
                await self._redis_client.client.delete(key)
                return

            await execution_recorder.record_steps(steps)
            await self._redis_client.client.delete(key)
            self._last_step_flush[execution_id] = time.monotonic()
            if update_execution_doc:
                last_step = steps[-1]
                await self._queue_execution_update(
                    execution_recorder,
                    execution_id,
                    last_step_id=str(last_step.get("step_uuid", "")),
                    last_step_name=str(last_step.get("step_name", "")),
                    nodes_passed=self._step_counters.get(execution_id, 0),
                    status=ExecutionStatus.RUNNING,
                    last_component_name=last_step.get("component_name"),
                )

        # Safety-cap eviction — keep at most MAX_ERRORED_STEPS_ENTRIES keys
        while len(self._errored_steps_by_execution) > MAX_ERRORED_STEPS_ENTRIES:
            oldest_key = next(iter(self._errored_steps_by_execution))
            self._errored_steps_by_execution.pop(oldest_key, None)

    async def flush_component_timings(self, execution_id: str | None) -> None:
        """Flush any buffered timing-bearing step records for an execution."""
        if not execution_id:
            return
        await self._component_timing_buffer.flush_timing_buffer(execution_id)

    async def record_component_timing(
        self,
        *,
        context: ExecutionContext,
        component_name: str,
        timing_scope: str,
        started_at: datetime,
        finished_at: datetime,
        duration_ms: int,
        status: str,
        component_description: str | None = None,
        reference_id: str | None = None,
        step_uuid: str | None = None,
        llm: bool | None = None,
        llm_calls: int = 0,
        llm_retry_count: int = 0,
        llm_retry_wait_seconds: float = 0.0,
        parent_component: str | None = None,
        parent_step_uuid: str | None = None,
        extra_fields: dict[str, Any] | None = None,
    ) -> None:
        """Buffer one nested timing-bearing execution-step payload."""
        execution_id = context.execution_id
        if (
            not execution_id
            or duration_ms < 0
            or not _should_record_timing_component(component_name)
        ):
            return

        timing_id = str(uuid4())
        active_span = self.current_span()
        resolved_parent_step_uuid = parent_step_uuid
        if resolved_parent_step_uuid is None and isinstance(active_span, ExecutionSpan):
            resolved_parent_step_uuid = active_span.step_uuid

        resolved_parent_component = parent_component
        if resolved_parent_component is None:
            if component_name == "service_line_agent":
                resolved_parent_component = "service_line_orchestrator"
            elif component_name.startswith("service_line_agent."):
                resolved_parent_component = "service_line_agent"
            elif component_name.startswith("coverage_analysis."):
                resolved_parent_component = "coverage_analysis"

        payload = {
            "execution_id": execution_id,
            "claim_id": context.claim_id,
            "organization_id": context.organization_id,
            "pipeline_name": context.pipeline_name,
            "step_uuid": step_uuid or timing_id,
            "step_name": component_name,
            "component_name": component_name,
            "description": component_description,
            "timing_scope": timing_scope,
            "started_at": started_at.astimezone(UTC).isoformat(),
            "finished_at": finished_at.astimezone(UTC).isoformat(),
            "duration_ms": duration_ms,
            "status": status,
            "timestamp": finished_at.astimezone(UTC).isoformat(),
            "reference_id": reference_id,
            "llm": bool(
                llm if llm is not None else component_name in LLM_TIMING_COMPONENTS
            ),
            "llm_calls": llm_calls,
            "llm_retry_count": llm_retry_count,
            "llm_retry_wait_seconds": llm_retry_wait_seconds,
            "parent_component": resolved_parent_component,
            "parent_step_uuid": resolved_parent_step_uuid,
            "environment": settings.AILEVATE_CUSTOMER_ENVIRONMENT,
        }
        if extra_fields:
            payload.update(extra_fields)
        await self._component_timing_buffer.buffer_timing(execution_id, payload)
        await self._component_timing_buffer.maybe_flush_timing_buffer(execution_id)

    async def record_terminal_step(  # noqa: PLR0913
        self,
        context: ExecutionContext,
        *,
        step_uuid: str,
        step_name: str,
        status: ExecutionStepStatus,
        error: dict[str, str] | None = None,
        component_name: str | None = None,
        component_description: str | None = None,
        execution_status: ExecutionStatus | None = None,
        last_component_name: str | None = None,
        error_count: int | None = None,
        force_execution_update: bool = False,
        extra_fields: dict[str, Any] | None = None,
    ) -> None:
        """Record a terminal step and update the execution document via one path."""
        execution_id = context.execution_id
        if not execution_id:
            return

        execution_recorder = await create_execution_recorder(
            context,
            data_client=self._data_client,
        )
        step_payload = execution_recorder._build_step_payload(
            step_uuid=step_uuid,
            step_name=step_name,
            status=status,
            error=error,
            component_name=component_name,
            component_description=component_description,
        )
        if extra_fields:
            step_payload.update(extra_fields)
        if not self._redis_client:
            if extra_fields:
                await execution_recorder.record_steps(step_payload)
            else:
                await execution_recorder.record_step(
                    step_uuid=step_uuid,
                    step_name=step_name,
                    status=status,
                    error=error,
                    component_name=component_name,
                    component_description=component_description,
                )
            errors = self._record_persisted_failure(
                execution_id=execution_id,
                step_uuid=step_uuid,
                status=status,
                error_count=error_count,
            )
            if execution_status is not None:
                await self._queue_execution_update(
                    execution_recorder,
                    execution_id,
                    force=force_execution_update,
                    last_step_id=step_uuid,
                    last_step_name=step_name,
                    nodes_passed=self._step_counters.get(execution_id, 0),
                    status=execution_status,
                    last_component_name=last_component_name,
                    errors=errors,
                )
            return

        await self._buffer_step(execution_id, step_payload)

        should_flush = status is ExecutionStepStatus.FAILED
        now = time.monotonic()
        last_flush = self._last_step_flush.get(execution_id, now)
        if (
            self._step_counters.get(execution_id, 0)
            % settings.EXECUTION_STEP_BATCH_SIZE
            == 0
            or now - last_flush >= settings.EXECUTION_STEP_FLUSH_INTERVAL_SECONDS
        ):
            should_flush = True

        if should_flush:
            await self._flush_step_buffer(
                execution_recorder,
                execution_id,
                update_execution_doc=execution_status is None,
            )

        errors = self._record_persisted_failure(
            execution_id=execution_id,
            step_uuid=step_uuid,
            status=status,
            error_count=error_count,
        )

        if execution_status is not None:
            await self._queue_execution_update(
                execution_recorder,
                execution_id,
                force=force_execution_update,
                last_step_id=step_uuid,
                last_step_name=step_name,
                nodes_passed=self._step_counters.get(execution_id, 0),
                status=execution_status,
                last_component_name=last_component_name,
                errors=errors,
            )

    def _record_persisted_failure(
        self,
        *,
        execution_id: str,
        step_uuid: str,
        status: ExecutionStepStatus,
        error_count: int | None,
    ) -> dict[str, Any] | None:
        """Track a failed step only after its execution-step record is persisted."""
        if status is not ExecutionStepStatus.FAILED:
            return None

        errors = self._append_errored_step(execution_id, step_uuid)
        if error_count is not None:
            errors["count"] = max(errors["count"], error_count)
        return errors

    async def flush_execution_updates(
        self,
        execution_recorder: ExecutionRecorder,
        execution_id: str | None,
    ) -> None:
        """Flush any pending debounced execution update to Elasticsearch."""
        if not execution_id:
            return
        await self._queue_execution_update(
            execution_recorder,
            execution_id,
            force=True,
        )

    async def finalize_execution(
        self,
        execution_recorder: ExecutionRecorder,
        execution_id: str | None,
        status: ExecutionStatus,
    ) -> None:
        """Persist a terminal status without racing later running updates."""
        if not execution_id:
            await execution_recorder.end_execution(status)
            return

        async with self._execution_update_lock(execution_id):
            final_status = self._resolve_final_status(execution_id, status)
            if await self._is_blocked_by_pending_interrupt(
                execution_id,
                final_status.value,
            ):
                final_status = ExecutionStatus.INTERRUPTED
            summary = {
                **self._execution_summaries.get(execution_id, {}),
                **self._pending_execution_updates.get(execution_id, {}),
            }
            errors = self._merge_execution_errors(execution_id, summary.get("errors"))
            nodes_passed = max(
                int(summary.get("nodes_passed") or 0),
                self._last_execution_nodes_passed.get(execution_id, 0),
                self._step_counters.get(execution_id, 0),
            )
            if "last_step_id" in summary and "last_step_name" in summary:
                await execution_recorder.update_execution(
                    last_step_id=str(summary["last_step_id"]),
                    last_step_name=str(summary["last_step_name"]),
                    nodes_passed=nodes_passed,
                    status=final_status,
                    last_component_name=summary.get("last_component_name"),
                    errors=errors or None,
                )
                self._last_execution_nodes_passed[execution_id] = nodes_passed
                self._pending_execution_updates.pop(execution_id, None)
            if errors:
                await execution_recorder.end_execution(final_status, errors=errors)
            else:
                await execution_recorder.end_execution(final_status)
            self._remember_terminal_status(execution_id, final_status.value)

    def _merge_execution_errors(
        self,
        execution_id: str,
        *error_payloads: Any,
    ) -> dict[str, Any]:
        """Return the monotonic error aggregate for one execution."""
        errored_steps: list[str] = []
        max_count = 0
        for payload in (
            *error_payloads,
            {"errored_steps": self._errored_steps_by_execution.get(execution_id, [])},
        ):
            if not isinstance(payload, dict):
                continue
            with contextlib.suppress(TypeError, ValueError):
                max_count = max(max_count, int(payload.get("count") or 0))
            for step_id in payload.get("errored_steps") or []:
                step_id = str(step_id)
                if step_id not in errored_steps:
                    errored_steps.append(step_id)

        if not errored_steps and max_count == 0:
            return {}
        return {
            "count": max(max_count, len(errored_steps)),
            "errored_steps": errored_steps,
        }

    def _remember_terminal_status(self, execution_id: str, status: str) -> None:
        """Retain terminal status protection for late asynchronous updates."""
        self._terminal_status_sent.pop(execution_id, None)
        self._terminal_status_sent[execution_id] = status
        while len(self._terminal_status_sent) > MAX_TERMINAL_STATUS_ENTRIES:
            oldest_execution_id = next(iter(self._terminal_status_sent))
            self._terminal_status_sent.pop(oldest_execution_id, None)

    def _is_status_transition_allowed(
        self,
        execution_id: str,
        requested_status: str,
    ) -> bool:
        """Return whether a status update may follow the persisted terminal state."""
        current_status = self._terminal_status_sent.get(execution_id)
        if current_status is None:
            return True
        if current_status == ExecutionStatus.INTERRUPT_REQUESTED.value:
            return requested_status in {
                ExecutionStatus.INTERRUPTED.value,
                ExecutionStatus.FAILED.value,
            }
        return requested_status == current_status

    def _resolve_final_status(
        self,
        execution_id: str,
        requested_status: ExecutionStatus,
    ) -> ExecutionStatus:
        """Resolve finalization without violating terminal status transitions."""
        current_status = self._terminal_status_sent.get(execution_id)
        if current_status is None or current_status == requested_status.value:
            return requested_status
        if current_status == ExecutionStatus.INTERRUPT_REQUESTED.value:
            if requested_status in {
                ExecutionStatus.INTERRUPTED,
                ExecutionStatus.FAILED,
            }:
                return requested_status
            return ExecutionStatus.INTERRUPTED
        return ExecutionStatus(current_status)

    async def _is_blocked_by_pending_interrupt(
        self,
        execution_id: str,
        requested_status: str,
    ) -> bool:
        """Return whether Redis interrupt state rejects a proposed status."""
        if requested_status in {
            ExecutionStatus.INTERRUPT_REQUESTED.value,
            ExecutionStatus.INTERRUPTED.value,
            ExecutionStatus.FAILED.value,
        }:
            return False
        return _interruption_enabled.get() and await self._has_pending_interrupt_signal(
            execution_id
        )

    async def _has_pending_interrupt_signal(self, execution_id: str) -> bool:
        """Return whether Redis currently contains an interrupt request."""
        if not self._interrupt_controller:
            return False
        try:
            return await anyio.to_thread.run_sync(
                self._interrupt_controller.should_stop,
                execution_id,
            )
        except Exception as error:  # noqa: BLE001
            logger.warning(
                "Failed to check interrupt signal before execution status update: %s",
                error,
                extra={"execution_id": execution_id},
            )
            return False

    def _append_errored_step(self, execution_id: str, step_id: str) -> dict[str, Any]:
        """Track errored step IDs and return payload for execution document update."""
        return self._step_buffer.append_errored_step(execution_id, step_id)

    @staticmethod
    def set_context(context: ExecutionContext) -> contextvars.Token:
        """Set the execution context for this request.

        This should be called before pipeline execution and the token
        should be reset after execution.

        Args:
            context: ExecutionContext for this pipeline execution.

        Returns:
            A token that can be used to reset the context.

        """
        return _execution_context.set(context)

    @staticmethod
    def reset_context(token: contextvars.Token) -> None:
        """Reset the execution context using a previously saved token.

        Args:
            token: Token returned from set_context().

        """
        _execution_context.reset(token)

    @staticmethod
    def get_context() -> ExecutionContext | None:
        """Get the current execution context (for the request).

        Returns:
            The current ExecutionContext or None if not set.

        """
        return _execution_context.get()

    async def initialize_execution(self, context: ExecutionContext) -> str:
        """Initialize execution recording for a given context.

        Args:
            context: ExecutionContext with organization, pipeline, claim (optional).

        Returns:
            The execution ID.

        """
        if not context.execution_id:
            execution_recorder = await create_execution_recorder(
                context, data_client=self._data_client
            )
            context.execution_id = await execution_recorder.start_execution()
        if context.execution_id:
            self._terminal_status_sent.pop(context.execution_id, None)
        return context.execution_id

    @contextlib.contextmanager
    def trace(
        self,
        operation_name: str,
        tags: dict[str, Any] | None = None,
        parent_span: Span | None = None,
    ) -> Iterator[Span]:
        """Create a span for tracing a pipeline operation.

        This implements Haystack's Tracer.trace() interface. The context manager
        pattern allows automatic tracking of component execution.

        Args:
            operation_name: Name of the operation being traced (e.g., component name).
            tags: Optional dict of tags to attach to this span.
            parent_span: Optional parent span (not used in this implementation).

        Yields:
            An ExecutionSpan that can be tagged with metadata.

        """
        context = self.get_context()

        # If no context is set, yield a no-op span
        if not context:
            logger.warning("No execution context set for tracer")
            yield ExecutionSpan(str(uuid4()), operation_name)
            return

        if not context.execution_id:
            logger.warning(
                "Execution not initialized, cannot create trace span",
                extra={"execution_id": context.execution_id},
            )
            yield ExecutionSpan(str(uuid4()), operation_name)
            return

        step_uuid = str(uuid4())
        active_parent_span = parent_span or self.current_span()

        # Extract component name from tags if available for better debugging
        # Haystack passes component metadata in tags with "haystack.component." prefix
        component_name = None
        is_component_span = False
        component_description = None
        parent_component_name = None
        parent_step_uuid = None
        if tags:
            # Haystack passes component name as "haystack.component.name"
            # See: haystack/core/pipeline/base.py _create_component_span()
            component_name = tags.get("haystack.component.name")
            component_type = tags.get(
                "haystack.component.fully_qualified_type"
            ) or tags.get("haystack.component.type")

            component_description = (
                get_description(component_type) if component_type else None
            ) or (get_description(component_name) if component_name else None)

            # A span is a component span if Haystack supplied a component name
            is_component_span = bool(component_name)

        if isinstance(active_parent_span, ExecutionSpan):
            parent_step_uuid = active_parent_span.step_uuid
            parent_component_name = active_parent_span.tags.get(
                "haystack.component.name"
            )

        # Use component_name if available, otherwise fall back to operation_name
        step_name = component_name or operation_name

        span = ExecutionSpan(step_uuid, step_name)
        llm_metrics_token = reset_llm_metrics()
        span_token = _current_span.set(span)
        recording = SpanRecordingCoordinator(
            context=context,
            track_recording_task=self._track_recording_task,
            record_terminal_step=self.record_terminal_step,
            append_errored_step=self._append_errored_step,
            set_final_status_hint=self.set_final_status_hint,
            save_snapshot_from_exception=self._save_snapshot_from_exception,
        )
        # Apply tags if provided
        if tags:
            span.set_tags(tags)
        if component_description:
            span.set_tag("component.description", component_description)

        # Check for interrupt signal before executing component
        # Only check if interrupt_controller exists and execution has an ID
        if (
            self._interrupt_controller
            and context.execution_id
            and _interruption_enabled.get()
        ):
            try:
                if self._interrupt_controller.should_stop(context.execution_id):
                    logger.warning(
                        f"Interrupt signal detected for execution "
                        f"{context.execution_id}, aborting before {operation_name}",
                        extra={
                            "execution_id": context.execution_id,
                            "operation_name": operation_name,
                            "component_name": component_name,
                        },
                    )
                    raise InterruptException(
                        f"Execution {context.execution_id} interrupted "
                        f"before {operation_name}"
                    )
            except Exception as e:
                # Graceful degradation: if Redis is unavailable, log warning
                # but continue execution without interrupt capability
                if "Redis" in str(type(e).__name__):
                    logger.warning(
                        f"Redis unavailable for interrupt check, "
                        f"continuing execution: {e}",
                        extra={
                            "execution_id": context.execution_id,
                            "operation_name": operation_name,
                        },
                    )
                else:
                    # Re-raise non-Redis exceptions (like InterruptException)
                    raise

        # Record step start
        logger.info(
            (
                "Trace span started: %s execution_id=%s component_name=%s "
                "is_component_span=%s"
            ),
            operation_name,
            context.execution_id,
            component_name,
            is_component_span,
        )

        try:
            yield span
            span.finish()

            # Track completed components for interrupt snapshot creation.
            # Must be called after yield so Haystack has had a chance to
            # set output tags on the span before we capture them.
            if component_name:
                self._track_completed_component(component_name, span)

            # Record step completion (success path)
            execution_id = context.execution_id
            if not execution_id:
                return

            current_count = self._step_counters.get(execution_id, 0) + 1
            self._step_counters[execution_id] = current_count
            logger.info(
                "Trace span completed: %s execution_id=%s",
                operation_name,
                context.execution_id,
            )
            span_info = SpanRecordingInfo(
                execution_id=execution_id,
                operation_name=operation_name,
                step_uuid=step_uuid,
                component_name=component_name,
                component_description=component_description,
                is_component_span=is_component_span,
                has_parent_span=active_parent_span is not None,
                current_count=current_count,
                started_at=span.started_at.isoformat(),
                finished_at=span.finished_at.isoformat() if span.finished_at else None,
                duration_ms=span.duration_ms,
                parent_component_name=parent_component_name,
                parent_step_uuid=parent_step_uuid,
                should_record_timing=bool(
                    component_name and _should_record_timing_component(component_name)
                ),
            )
            recording.dispatch_recording(
                recording.record_success(span_info),
                action_label="step completion",
                operation_name=operation_name,
            )

        except Exception as e:
            span.finish()
            # An error occurred during step execution
            logger.error(
                (
                    "Trace span failed: %s - %s: %s execution_id=%s "
                    "component_name=%s is_component_span=%s"
                ),
                operation_name,
                type(e).__name__,
                str(e),
                context.execution_id,
                component_name,
                is_component_span,
            )

            # Record error information
            error_dict = {
                "type": type(e).__name__,
                "message": str(e),
            }

            # Try to save snapshot from exception if available
            # Capture exception reference for async wrapper
            exception = e

            # Guard: only the innermost interrupt-catching span should schedule
            # the snapshot save. Non-interrupt failures must not consume this
            # dedupe gate, otherwise a later real interrupt in the same execution
            # would skip snapshot scheduling entirely.
            interrupt_exc = _find_interrupt_in_chain(e)
            _exec_id_for_dedup = context.execution_id or ""
            if (
                interrupt_exc
                and _exec_id_for_dedup
                and _exec_id_for_dedup not in self._interrupt_snapshot_scheduled
            ):
                self._interrupt_snapshot_scheduled.add(_exec_id_for_dedup)
                recording.dispatch_recording(
                    recording.schedule_snapshot_save(
                        exception=exception,
                        component_name=component_name,
                        error_dict=error_dict,
                    ),
                    action_label="snapshot save",
                    operation_name=operation_name,
                )

            execution_id = context.execution_id
            if execution_id:
                span_info = SpanRecordingInfo(
                    execution_id=execution_id,
                    operation_name=operation_name,
                    step_uuid=step_uuid,
                    component_name=component_name,
                    component_description=component_description,
                    is_component_span=is_component_span,
                    has_parent_span=active_parent_span is not None,
                    current_count=self._step_counters.get(execution_id, 0),
                    started_at=span.started_at.isoformat(),
                    finished_at=(
                        span.finished_at.isoformat() if span.finished_at else None
                    ),
                    duration_ms=span.duration_ms,
                    parent_component_name=parent_component_name,
                    parent_step_uuid=parent_step_uuid,
                    should_record_timing=bool(
                        component_name
                        and _should_record_timing_component(component_name)
                    ),
                )
                recording.dispatch_recording(
                    recording.record_failure(
                        span_info,
                        error_dict=error_dict,
                        is_interrupt=bool(interrupt_exc),
                    ),
                    action_label="step error",
                    operation_name=operation_name,
                )

            # Re-raise the exception to allow Haystack/upstream handlers to catch it
            raise
        finally:
            restore_llm_metrics(llm_metrics_token)
            _current_span.reset(span_token)

    def _track_completed_component(
        self, component_name: str, span: ExecutionSpan
    ) -> None:
        """Track a completed component for snapshot creation.

        Args:
            component_name: Name of the component that completed.
            span: The execution span containing component outputs.

        """
        self._snapshot_coordinator.track_completed_component(component_name, span)

    async def _save_snapshot_from_exception(
        self,
        exception: Exception,
        context: ExecutionContext,
        component_name: str | None,
        error_dict: dict[str, str],
    ) -> None:
        """Save a resumable snapshot when an execution is interrupted.

        execution_snapshots exists solely to support the resume endpoint.
        A record is written only when our InterruptException fires — that is,
        only when the interrupt endpoint was explicitly called.

        Args:
            exception: The exception that was raised.
            context: The current execution context.
            component_name: Name of the component where exception occurred.
            error_dict: Dictionary containing error type and message.

        """
        await self._snapshot_coordinator.save_snapshot_from_exception(
            exception=exception,
            context=context,
            component_name=component_name,
            error_dict=error_dict,
            find_interrupt_in_chain=_find_interrupt_in_chain,
        )

    def current_span(self) -> Span | None:
        """Get the currently active span.

        Returns:
            The current ExecutionSpan if one is active, None otherwise.

        """
        return _current_span.get()

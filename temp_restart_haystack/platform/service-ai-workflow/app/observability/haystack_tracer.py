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
from library_ai_redis_client import KeyBuilder, KeyNamespace, RedisManager

from app.core.config import settings
from app.execution import InterruptController, InterruptException
from app.observability.component_registry import get_description
from app.observability.context import (
    execution_context_var as _execution_context,
)
from app.observability.context import (
    interruption_enabled_var as _interruption_enabled,
)
from app.observability.execution_lifecycle import execution_context  # noqa: F401
from app.observability.snapshots import SnapshotCoordinator
from app.observability.span import ExecutionSpan
from app.observability.span_recording import (
    SpanRecordingCoordinator,
    SpanRecordingInfo,
)
from app.observability.step_buffer import ExecutionStepBuffer
from app.services.feature_flag_service import feature_flag_service  # noqa: F401

if TYPE_CHECKING:
    from app.managers.snapshot_manager import SnapshotManager

logger = setup_logging()

# Safety cap on the number of errored-step entries tracked per execution.
# Prevents unbounded dict growth when a pipeline produces many errors.
MAX_ERRORED_STEPS_ENTRIES = 500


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
        self._step_flush_locks: dict[str, asyncio.Lock] = {}
        self._execution_update_locks: dict[str, asyncio.Lock] = {}
        # Tracks executions for which a snapshot save has already been scheduled.
        # Keyed by execution_id to prevent duplicate saves across async task
        # boundaries (ContextVar-based dedup fails when spans run in separate
        # asyncio tasks — child tasks get a copy of the context, so mutations
        # in the component task are invisible to the parent pipeline task).
        self._interrupt_snapshot_scheduled: set[str] = set()
        key_builder = KeyBuilder(prefix=settings.SERVICE_NAME)
        self._pipeline_running_namespace: KeyNamespace = key_builder.ns(
            "pipeline-running", version=1
        )
        self._step_buffer_namespace: KeyNamespace = key_builder.ns(
            "execution-steps-buffer", version=1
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
            self._step_flush_locks.pop(execution_id, None)
            self._execution_update_locks.pop(execution_id, None)
            self._interrupt_snapshot_scheduled.discard(execution_id)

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
                pending[key] = value

            if not pending:
                return False

            status = pending.get("status")
            status_value = (
                status.value if isinstance(status, ExecutionStatus) else status
            )
            is_terminal = status_value in {
                ExecutionStatus.SUCCESS.value,
                ExecutionStatus.FAILED.value,
                ExecutionStatus.SKIPPED.value,
                ExecutionStatus.PARTIAL_SUCCESS.value,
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

            await execution_recorder.update_execution(**pending)
            self._last_execution_update[execution_id] = now
            self._last_execution_nodes_passed[execution_id] = nodes_passed
            self._pending_execution_updates.pop(execution_id, None)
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
        errors: dict[str, Any] | None = None,
        force_execution_update: bool = False,
    ) -> None:
        """Record a terminal step and update the execution document via one path."""
        execution_id = context.execution_id
        if not execution_id:
            return

        execution_recorder = ExecutionRecorder(context, data_client=self._data_client)
        if not self._redis_client:
            await execution_recorder.record_step(
                step_uuid=step_uuid,
                step_name=step_name,
                status=status,
                error=error,
                component_name=component_name,
                component_description=component_description,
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

        step_payload = execution_recorder._build_step_payload(
            step_uuid=step_uuid,
            step_name=step_name,
            status=status,
            error=error,
            component_name=component_name,
            component_description=component_description,
        )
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
            execution_recorder = ExecutionRecorder(
                context, data_client=self._data_client
            )
            context.execution_id = await execution_recorder.start_execution()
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

        # Extract component name from tags if available for better debugging
        # Haystack passes component metadata in tags with "haystack.component." prefix
        component_name = None
        is_component_span = False
        component_description = None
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

        # Use component_name if available, otherwise fall back to operation_name
        step_name = component_name or operation_name

        span = ExecutionSpan(step_uuid, step_name)
        recording = SpanRecordingCoordinator(
            context=context,
            track_recording_task=self._track_recording_task,
            record_terminal_step=self.record_terminal_step,
            append_errored_step=self._append_errored_step,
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
            f"Trace span started: {operation_name}",
            extra={
                "execution_id": context.execution_id,
                "span_name": operation_name,
                "component_name": component_name,
                "is_component_span": is_component_span,
            },
        )

        try:
            yield span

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
                f"Trace span completed: {operation_name}",
                extra={
                    "execution_id": context.execution_id,
                    "span_name": operation_name,
                },
            )
            span_info = SpanRecordingInfo(
                execution_id=execution_id,
                operation_name=operation_name,
                step_uuid=step_uuid,
                component_name=component_name,
                component_description=component_description,
                is_component_span=is_component_span,
                current_count=current_count,
            )
            recording.dispatch_recording(
                recording.record_success(span_info),
                action_label="step completion",
                operation_name=operation_name,
            )

        except Exception as e:
            # An error occurred during step execution
            logger.error(
                f"Trace span failed: {operation_name} - {type(e).__name__}: {str(e)}",
                extra={
                    "execution_id": context.execution_id,
                    "span_name": operation_name,
                    "is_component_span": is_component_span,
                    "component_name": component_name,
                },
            )

            # Record error information
            error_dict = {
                "type": type(e).__name__,
                "message": str(e),
            }

            # Try to save snapshot from exception if available
            # Capture exception reference for async wrapper
            exception = e

            # Guard: only the innermost trace() span should save the snapshot.
            # Multiple nested spans (inner component → sub-pipeline component →
            # outer pipeline) all catch the same propagating exception in sequence.
            # The first (innermost) span sets the flag and schedules the save;
            # outer spans see the flag already set and skip.  execution_context's
            # error handler also checks this flag to avoid a final duplicate save.
            # Dedup guard: only the first span to catch this interrupt should
            # schedule a snapshot save. Multiple nested spans (inner component
            # task → outer pipeline task) all catch the same propagating
            # exception. We key by execution_id on the tracer singleton because
            # ContextVar mutations in child tasks are invisible to parent tasks.
            _exec_id_for_dedup = context.execution_id or ""
            if _exec_id_for_dedup and (
                _exec_id_for_dedup not in self._interrupt_snapshot_scheduled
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
                    current_count=self._step_counters.get(execution_id, 0),
                )
                recording.dispatch_recording(
                    recording.record_failure(span_info, error_dict=error_dict),
                    action_label="step error",
                    operation_name=operation_name,
                )

            # Re-raise the exception to allow Haystack/upstream handlers to catch it
            raise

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
        return None  # Not tracking current span in this implementation

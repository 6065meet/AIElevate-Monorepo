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
from typing import Any
from uuid import uuid4

import anyio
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
from app.services.feature_flag_service import feature_flag_service

logger = setup_logging()

# Context variable to store the current execution context per request
_execution_context: contextvars.ContextVar[ExecutionContext | None] = (
    contextvars.ContextVar("execution_context", default=None)
)

# Context variable to cache feature flag evaluation per execution
_interruption_enabled: contextvars.ContextVar[bool | None] = contextvars.ContextVar(
    "interruption_enabled", default=None
)

# Safety cap on the number of errored-step entries tracked per execution.
# Prevents unbounded dict growth when a pipeline produces many errors.
MAX_ERRORED_STEPS_ENTRIES = 500


class ExecutionSpan(Span):
    """Wrapper around step execution data that implements Haystack's Span interface."""

    def __init__(self, step_uuid: str, step_name: str) -> None:
        """Initialize a span for tracking a single execution step.

        Args:
            step_uuid: Unique identifier for this step.
            step_name: Human-readable name of the step/component.

        """
        self.step_uuid = step_uuid
        self.step_name = step_name
        self.tags: dict[str, Any] = {}

    def set_tag(self, key: str, value: Any) -> None:
        """Store a tag on this span.

        Args:
            key: Tag key/name.
            value: Tag value (should be a primitive type or string).

        """
        self.tags[key] = value

    def set_tags(self, tags: dict[str, Any]) -> None:
        """Store multiple tags on this span.

        Args:
            tags: Dictionary of tags to set.

        """
        self.tags.update(tags)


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
    ) -> None:
        """Initialize the execution tracer (should be called once at startup).

        Args:
            interrupt_controller: Optional InterruptController for checking
                interrupt signals. If provided, the tracer will check for
                interrupts before each component execution.
            redis_client: Optional Redis manager used for step buffering and
                execution running-state keys.

        """
        super().__init__()
        self._interrupt_controller = interrupt_controller
        self._redis_client = redis_client
        self._step_counters: dict[str, int] = {}
        self._last_step_flush: dict[str, float] = {}
        self._errored_steps_by_execution: dict[str, list[str]] = {}
        self._pending_record_tasks_by_execution: dict[str, set[asyncio.Task]] = {}
        key_builder = KeyBuilder(prefix=settings.SERVICE_NAME)
        self._pipeline_running_namespace: KeyNamespace = key_builder.ns(
            "pipeline-running", version=1
        )
        self._step_buffer_namespace: KeyNamespace = key_builder.ns(
            "execution-steps-buffer", version=1
        )
        # Shared HTTP client for all execution recording calls.
        # Avoids creating a new DataServiceClient (httpx.AsyncClient pool)
        # per component span — ~25 unclosed pools per claim otherwise.
        self._data_client = DataServiceClient()

    def clear_error_tracking(self, execution_id: str | None) -> None:
        """Clear cached errored step IDs for an execution.

        Also enforces a safety cap: if the dict has grown beyond
        ``MAX_ERRORED_STEPS_ENTRIES`` (e.g. because ``execution_context``
        was bypassed), evict the oldest entries.
        """
        if execution_id:
            self._errored_steps_by_execution.pop(execution_id, None)
            self._step_counters.pop(execution_id, None)
            self._last_step_flush.pop(execution_id, None)
            self._pending_record_tasks_by_execution.pop(execution_id, None)

    def _track_recording_task(self, execution_id: str, task: asyncio.Task) -> None:
        """Track in-flight async recording task for an execution."""
        task_set = self._pending_record_tasks_by_execution.setdefault(
            execution_id, set()
        )
        task_set.add(task)

        def _cleanup(_done: asyncio.Task) -> None:
            pending = self._pending_record_tasks_by_execution.get(execution_id)
            if pending is None:
                return
            pending.discard(task)
            if not pending:
                self._pending_record_tasks_by_execution.pop(execution_id, None)

        task.add_done_callback(_cleanup)

    async def _drain_pending_recording_tasks(
        self, execution_id: str, timeout_seconds: float = 5.0
    ) -> None:
        """Wait for in-flight step recording tasks before final flush."""
        pending = self._pending_record_tasks_by_execution.get(execution_id)
        if not pending:
            return
        try:
            await asyncio.wait(pending.copy(), timeout=timeout_seconds)
        except Exception as exc:
            logger.warning(
                "Failed waiting for pending recording tasks",
                extra={"execution_id": execution_id, "error": str(exc)},
            )

    def _running_key(self, organization_id: str) -> str:
        """Redis key for per-organization running execution state."""
        return self._pipeline_running_namespace.key(organization_id)

    def _step_buffer_key(self, execution_id: str) -> str:
        """Redis key used to buffer execution step payloads."""
        return self._step_buffer_namespace.key(execution_id)

    async def _set_running_state(self, context: ExecutionContext) -> None:
        """Set running-state key in Redis for executor gating checks."""
        if not self._redis_client or not context.execution_id:
            return
        await self._redis_client.client.set(
            self._running_key(context.organization_id),
            context.execution_id,
            ex=settings.EXECUTION_RUNNING_TTL_SECONDS,
        )

    async def _clear_running_state(self, context: ExecutionContext) -> None:
        """Clear running-state key in Redis once execution completes."""
        if not self._redis_client:
            return
        key = self._running_key(context.organization_id)
        await self._redis_client.client.delete(key)

    async def _buffer_step(
        self, execution_id: str, step_payload: dict[str, Any]
    ) -> None:
        """Append a step payload to Redis for batched persistence."""
        if not self._redis_client:
            return
        key = self._step_buffer_key(execution_id)
        await self._redis_client.client.rpush(key, json.dumps(step_payload))
        await self._redis_client.client.expire(
            key, settings.EXECUTION_STEP_BUFFER_TTL_SECONDS
        )

    async def _flush_step_buffer(
        self, execution_recorder: ExecutionRecorder, execution_id: str
    ) -> None:
        """Flush all buffered step payloads from Redis to Elasticsearch."""
        if not self._redis_client:
            return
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
        last_step = steps[-1]
        await execution_recorder.update_execution(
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

    def _append_errored_step(self, execution_id: str, step_id: str) -> dict[str, Any]:
        """Track errored step IDs and return payload for execution document update."""
        errored_steps = self._errored_steps_by_execution.setdefault(execution_id, [])
        if step_id not in errored_steps:
            errored_steps.append(step_id)

        return {
            "count": len(errored_steps),
            "errored_steps": errored_steps.copy(),
        }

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

        # Use component_name if available, otherwise fall back to operation_name
        step_name = component_name or operation_name

        span = ExecutionSpan(step_uuid, step_name)
        execution_recorder = ExecutionRecorder(context, data_client=self._data_client)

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

        def _dispatch_recording(coro, action_label: str) -> None:
            try:
                loop = asyncio.get_running_loop()
            except RuntimeError:
                try:
                    asyncio.run(coro)
                except Exception as e:
                    logger.warning(
                        f"Failed to record {action_label} for {operation_name}: {e}",
                        extra={"execution_id": context.execution_id},
                    )
                return

            def _handle_task_result(task: asyncio.Task) -> None:
                try:
                    task.result()
                except asyncio.CancelledError:
                    return
                except Exception as e:
                    logger.warning(
                        f"Failed to record {action_label} for {operation_name}: {e}",
                        extra={"execution_id": context.execution_id},
                    )

            try:
                task = loop.create_task(coro)
                if context.execution_id:
                    self._track_recording_task(context.execution_id, task)
                task.add_done_callback(_handle_task_result)
            except Exception as e:
                if hasattr(coro, "close"):
                    coro.close()
                logger.warning(
                    f"Failed to record {action_label} for {operation_name}: {e}",
                    extra={"execution_id": context.execution_id},
                )

        try:
            yield span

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

            async def _record_success_step() -> None:
                if not self._redis_client:
                    await execution_recorder.record_step(
                        step_uuid=step_uuid,
                        step_name=operation_name,
                        status=ExecutionStepStatus.SUCCESS,
                        component_name=component_name,
                        component_description=component_description,
                    )
                    return

                step_payload = execution_recorder._build_step_payload(
                    step_uuid=step_uuid,
                    step_name=operation_name,
                    status=ExecutionStepStatus.SUCCESS,
                    component_name=component_name,
                    component_description=component_description,
                )
                await self._buffer_step(execution_id, step_payload)

                now = time.monotonic()
                last_flush = self._last_step_flush.get(execution_id, now)
                if (
                    current_count % settings.EXECUTION_STEP_BATCH_SIZE == 0
                    or now - last_flush
                    >= settings.EXECUTION_STEP_FLUSH_INTERVAL_SECONDS
                ):
                    await self._flush_step_buffer(execution_recorder, execution_id)

            _dispatch_recording(_record_success_step(), "step completion")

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

            async def _record_failed_step_and_update_execution() -> None:
                execution_id = context.execution_id
                if not execution_id:
                    return

                if not self._redis_client:
                    await execution_recorder.record_step(
                        step_uuid=step_uuid,
                        step_name=operation_name,
                        status=ExecutionStepStatus.FAILED,
                        error=error_dict,
                        component_name=component_name,
                        component_description=component_description,
                    )
                else:
                    step_payload = execution_recorder._build_step_payload(
                        step_uuid=step_uuid,
                        step_name=operation_name,
                        status=ExecutionStepStatus.FAILED,
                        error=error_dict,
                        component_name=component_name,
                        component_description=component_description,
                    )
                    await self._buffer_step(execution_id, step_payload)
                    await self._flush_step_buffer(execution_recorder, execution_id)

                # Only set last_component_name if this step is a component (not a wrapper) # noqa
                final_component_name = component_name if is_component_span else None
                errors = self._append_errored_step(execution_id, step_uuid)
                await execution_recorder.update_execution(
                    last_step_id=step_uuid,
                    last_step_name=operation_name,
                    nodes_passed=self._step_counters.get(execution_id, 0),
                    status=ExecutionStatus.FAILED,
                    last_component_name=final_component_name,
                    errors=errors,
                )

            _dispatch_recording(
                _record_failed_step_and_update_execution(),
                "step error",
            )

            # Re-raise the exception to allow Haystack/upstream handlers to catch it
            raise

    def current_span(self) -> Span | None:
        """Get the currently active span.

        Returns:
            The current ExecutionSpan if one is active, None otherwise.

        """
        return None  # Not tracking current span in this implementation


@contextlib.asynccontextmanager
async def execution_context(
    context: ExecutionContext,
    owner_id: str | None = None,
    lease_ttl: int | None = None,
    heartbeat_interval: float = 15.0,
) -> Iterator[str]:
    """Async context manager for setting execution context.

    This manages both the context variable and the execution record lifecycle,
    as well as optional ownership lease acquisition for interrupt coordination.
    When owner_id is provided, automatically starts a heartbeat to renew the
    lease during long-running executions.

    Usage:
        context = ExecutionContext(
            organization_id="...",
            pipeline_name="...",
            claim_id="..."  # optional, for per-claim tracing
        )
        async with execution_context(
            context, owner_id="worker-1", lease_ttl=60
        ) as execution_id:
            result = await pipeline.run_async(...)

    Args:
        context: ExecutionContext for this pipeline execution.
        owner_id: Optional owner identifier for lease acquisition.
            If provided, will acquire ownership lease via InterruptController
            and start automatic heartbeat for lease renewal.
        lease_ttl: Optional TTL in seconds for ownership lease.
            Uses controller default if not provided.
        heartbeat_interval: Interval in seconds between heartbeat renewals
            (default: 15). Only used when owner_id is provided.

    Yields:
        The execution ID.

    """
    # Get tracer instance from Haystack
    from haystack import tracing

    from app.execution.heartbeat import OwnershipHeartbeat

    if not isinstance(tracing.tracer.actual_tracer, HaystackExecutionTracer):
        raise RuntimeError(
            "HaystackExecutionTracer not set as global tracer. "
            "Call: haystack.tracing.enable_tracing(HaystackExecutionTracer()) "
            "at application startup."
        )

    tracer_instance: HaystackExecutionTracer = tracing.tracer.actual_tracer
    interrupt_controller = tracer_instance._interrupt_controller

    # Initialize execution recording
    try:
        execution_id = await tracer_instance.initialize_execution(context)
        execution_recorder = ExecutionRecorder(
            context, data_client=tracer_instance._data_client
        )
        try:
            await tracer_instance._set_running_state(context)
        except Exception as running_err:
            logger.warning(
                f"Failed to set running-state key for execution "
                f"{context.execution_id}: {running_err}"
            )
        await execution_recorder.update_execution(
            last_step_id="",
            last_step_name="",
            nodes_passed=0,
            status=ExecutionStatus.RUNNING,
        )

        # Evaluate feature flag once per execution and cache in context variable
        # Evaluate if interrupt_controller exists (needed for both interrupt checks
        # and ownership/heartbeat)
        interruption_enabled = False
        if interrupt_controller:
            flag_detail = feature_flag_service.get_variation_detail(
                "release-ai-11224-allow-pipeline-interruption",
                default=False,
                service_name="service-ai-workflow",
                environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
                feature_area="enable-interruption",
            )
            interruption_enabled = flag_detail["value"]

        # Cache flag value for this execution to avoid repeated LaunchDarkly calls
        _interruption_enabled.set(interruption_enabled)

        # Acquire ownership lease if interruption enabled AND owner_id provided
        ownership_acquired = False
        heartbeat = None
        if interruption_enabled and interrupt_controller and owner_id and execution_id:
            try:
                ownership_acquired = await anyio.to_thread.run_sync(
                    interrupt_controller.acquire_ownership,
                    execution_id,
                    owner_id,
                    lease_ttl,
                )
                if ownership_acquired:
                    logger.info(
                        f"Acquired ownership lease for execution {execution_id}",
                        extra={
                            "execution_id": execution_id,
                            "owner_id": owner_id,
                            "lease_ttl": lease_ttl,
                        },
                    )
                    # Start heartbeat to renew lease during execution
                    heartbeat = OwnershipHeartbeat(
                        controller=interrupt_controller,
                        execution_id=execution_id,
                        owner_id=owner_id,
                        interval=heartbeat_interval,
                        lease_ttl=lease_ttl,
                    )
                    await heartbeat.start()
                else:
                    logger.warning(
                        f"Failed to acquire ownership lease for execution "
                        f"{execution_id} - another owner may hold the lease",
                        extra={"execution_id": execution_id, "owner_id": owner_id},
                    )
            except Exception as e:
                logger.error(
                    f"Error acquiring ownership lease: {e}",
                    extra={"execution_id": execution_id, "owner_id": owner_id},
                )

        # Set context for this request
        token = HaystackExecutionTracer.set_context(context)

        try:
            yield execution_id
        except Exception as pipeline_error:
            # Pipeline execution failed - record the failure before re-raising
            HaystackExecutionTracer.reset_context(token)

            # Stop heartbeat if running
            if heartbeat:
                try:
                    await heartbeat.stop()
                except Exception as e:
                    logger.error(
                        f"Failed to stop heartbeat: {e}",
                        extra={"execution_id": execution_id},
                    )

            # Release ownership lease if acquired
            if ownership_acquired and interrupt_controller and execution_id:
                try:
                    await anyio.to_thread.run_sync(
                        interrupt_controller.release_ownership, execution_id
                    )
                    logger.info(
                        f"Released ownership lease for execution {execution_id}",
                        extra={"execution_id": execution_id},
                    )
                except Exception as e:
                    logger.error(
                        f"Failed to release ownership lease: {e}",
                        extra={"execution_id": execution_id},
                    )

            error_dict = {
                "type": type(pipeline_error).__name__,
                "message": str(pipeline_error),
            }

            try:
                if context.execution_id:
                    await tracer_instance._drain_pending_recording_tasks(
                        context.execution_id
                    )
                    await tracer_instance._flush_step_buffer(
                        execution_recorder, context.execution_id
                    )
                await execution_recorder.end_execution(ExecutionStatus.FAILED)
                await tracer_instance._clear_running_state(context)
                logger.error(
                    f"Execution {context.execution_id} failed: {error_dict}",
                    extra={"execution_id": context.execution_id},
                )
            except Exception as e:
                logger.error(f"Failed to record execution failure: {e}")

            # Re-raise the original pipeline error
            raise
        else:
            # Pipeline execution succeeded
            HaystackExecutionTracer.reset_context(token)

            # Stop heartbeat if running
            if heartbeat:
                try:
                    await heartbeat.stop()
                except Exception as e:
                    logger.error(
                        f"Failed to stop heartbeat: {e}",
                        extra={"execution_id": execution_id},
                    )

            # Release ownership lease if acquired
            if ownership_acquired and interrupt_controller and execution_id:
                try:
                    await anyio.to_thread.run_sync(
                        interrupt_controller.release_ownership, execution_id
                    )
                    logger.info(
                        f"Released ownership lease for execution {execution_id}",
                        extra={"execution_id": execution_id},
                    )
                except Exception as e:
                    logger.error(
                        f"Failed to release ownership lease: {e}",
                        extra={"execution_id": execution_id},
                    )

            # End execution with success status
            try:
                if context.execution_id:
                    await tracer_instance._drain_pending_recording_tasks(
                        context.execution_id
                    )
                    await tracer_instance._flush_step_buffer(
                        execution_recorder, context.execution_id
                    )
                await execution_recorder.end_execution(ExecutionStatus.SUCCESS)
                await tracer_instance._clear_running_state(context)
            except Exception as e:
                logger.error(f"Failed to end execution: {e}")
        finally:
            try:
                await tracer_instance._clear_running_state(context)
            except Exception as clear_err:
                logger.warning(
                    f"Failed to clear running-state key for execution "
                    f"{context.execution_id}: {clear_err}"
                )
            tracer_instance.clear_error_tracking(context.execution_id)

    except Exception as e:
        logger.error(f"Error in execution context: {e}")
        raise

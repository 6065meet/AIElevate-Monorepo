"""Custom Haystack Tracer for capturing pipeline execution events.

This tracer implements Haystack's Tracer interface to record pipeline execution
traces to Elasticsearch. It tracks component execution flow and step-level details.

The tracer is designed to be set globally via haystack.tracing.enable_tracing(),
but each request context can have its own ExecutionContext with unique pipeline
and organization details. This allows a single tracer instance to handle multiple
concurrent requests with different metadata.

Reference: https://docs.haystack.deepset.ai/docs/tracing (v2.22)
"""

import contextlib
import contextvars
from collections.abc import Iterator
from typing import Any
from uuid import uuid4

import anyio
from haystack.tracing import Span, Tracer
from library_ai_executions import ExecutionContext, ExecutionRecorder, ExecutionStatus
from library_ai_logging.logging_config import setup_logging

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

    def __init__(self, interrupt_controller: InterruptController | None = None) -> None:
        """Initialize the execution tracer (should be called once at startup).

        Args:
            interrupt_controller: Optional InterruptController for checking
                interrupt signals. If provided, the tracer will check for
                interrupts before each component execution.

        """
        super().__init__()
        self._step_counter = 0
        self._interrupt_controller = interrupt_controller
        self._errored_steps_by_execution: dict[str, list[str]] = {}

    def clear_error_tracking(self, execution_id: str | None) -> None:
        """Clear cached errored step IDs for an execution."""
        if execution_id:
            self._errored_steps_by_execution.pop(execution_id, None)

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
            execution_recorder = ExecutionRecorder(context)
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
        execution_recorder = ExecutionRecorder(context)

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

        import asyncio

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
                task.add_done_callback(_handle_task_result)
            except Exception as e:
                if hasattr(coro, "close"):
                    coro.close()
                logger.warning(
                    f"Failed to record {action_label} for {operation_name}: {e}",
                    extra={"execution_id": context.execution_id},
                )

        _dispatch_recording(
            execution_recorder.record_step_started(
                step_uuid=step_uuid,
                step_name=operation_name,
                component_name=component_name,
                component_description=component_description,
            ),
            "step start",
        )

        try:
            yield span

            # Record step completion (success path)
            self._step_counter += 1
            logger.info(
                f"Trace span completed: {operation_name}",
                extra={
                    "execution_id": context.execution_id,
                    "span_name": operation_name,
                },
            )

            _dispatch_recording(
                execution_recorder.record_step_completed(
                    step_uuid=step_uuid,
                    step_name=operation_name,
                    status=ExecutionStatus.SUCCESS,
                    component_name=component_name,
                    component_description=component_description,
                ),
                "step completion",
            )

            _dispatch_recording(
                execution_recorder.update_execution(
                    last_step_id=step_uuid,
                    last_step_name=operation_name,
                    nodes_passed=self._step_counter,
                    status=ExecutionStatus.STARTED,
                    last_component_name=component_name,
                ),
                "execution update",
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

            async def _record_failed_step_and_update_execution() -> None:
                execution_step_id = await execution_recorder.record_step_completed(
                    step_uuid=step_uuid,
                    step_name=operation_name,
                    status=ExecutionStatus.FAILED,
                    error=error_dict,
                    component_name=component_name,
                    component_description=component_description,
                )

                # Only set last_component_name if this step is a component (not a wrapper) # noqa
                final_component_name = component_name if is_component_span else None
                errors = self._append_errored_step(
                    context.execution_id, execution_step_id
                )
                await execution_recorder.update_execution(
                    last_step_id=step_uuid,
                    last_step_name=operation_name,
                    nodes_passed=self._step_counter,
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

            execution_recorder = ExecutionRecorder(context)
            try:
                await execution_recorder.end_execution(ExecutionStatus.FAILED)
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
            execution_recorder = ExecutionRecorder(context)
            try:
                await execution_recorder.end_execution(ExecutionStatus.SUCCESS)
            except Exception as e:
                logger.error(f"Failed to end execution: {e}")
        finally:
            tracer_instance.clear_error_tracking(context.execution_id)

    except Exception as e:
        logger.error(f"Error in execution context: {e}")
        raise

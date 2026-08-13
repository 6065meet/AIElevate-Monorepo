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
from haystack.core.errors import BreakpointException, PipelineRuntimeError
from haystack.tracing import Span, Tracer
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions import ExecutionContext, ExecutionRecorder, ExecutionStatus
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.execution import InterruptController, InterruptException
from app.managers.snapshot_manager import SnapshotManager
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

# Context variable to track component outputs for snapshot creation
_component_outputs: contextvars.ContextVar[dict[str, Any] | None] = (
    contextvars.ContextVar("component_outputs", default=None)
)

# Context variable to track completed and pending components
_pipeline_state: contextvars.ContextVar[dict[str, list[str]] | None] = (
    contextvars.ContextVar("pipeline_state", default=None)
)

# Context variable to store original pipeline inputs for snapshot
_pipeline_inputs: contextvars.ContextVar[dict[str, Any] | None] = (
    contextvars.ContextVar("pipeline_inputs", default=None)
)

# Context variable to track component visit counts (for Haystack native snapshot)
_component_visits: contextvars.ContextVar[dict[str, int] | None] = (
    contextvars.ContextVar("component_visits", default=None)
)

# Context variable to track ordered component names (execution order)
_ordered_component_names: contextvars.ContextVar[list[str] | None] = (
    contextvars.ContextVar("ordered_component_names", default=None)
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

    def __init__(
        self,
        interrupt_controller: InterruptController | None = None,
        data_client: DataServiceClient | None = None,
    ) -> None:
        """Initialize the execution tracer (should be called once at startup).

        Args:
            interrupt_controller: Optional InterruptController for checking
                interrupt signals. If provided, the tracer will check for
                interrupts before each component execution.
            data_client: Optional DataServiceClient for snapshot operations.

        """
        super().__init__()
        self._step_counter = 0
        self._interrupt_controller = interrupt_controller
        self._data_client = data_client
        self._snapshot_manager = (
            SnapshotManager(data_client) if data_client else None
        )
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

            # Track completed component for snapshot if this is a component
            if component_name:
                self._track_completed_component(component_name, span)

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

            # Try to save snapshot from exception if available
            # Capture exception reference for async wrapper
            exception = e

            # Need to handle async in sync context
            async def _save_snapshot_wrapper() -> None:
                await self._save_snapshot_from_exception(
                    exception, context, component_name, error_dict
                )

            import asyncio
            try:
                asyncio.get_running_loop()
                asyncio.create_task(_save_snapshot_wrapper())
            except RuntimeError:
                asyncio.run(_save_snapshot_wrapper())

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

    def _track_completed_component(
        self, component_name: str, span: ExecutionSpan
    ) -> None:
        """Track a completed component for snapshot creation.

        Args:
            component_name: Name of the component that completed.
            span: The execution span containing component outputs.

        """
        pipeline_state = _pipeline_state.get()
        if not pipeline_state:
            return

        pipeline_state["completed"].append(component_name)

        # Track component visits for Haystack native snapshot
        component_visits = _component_visits.get() or {}
        component_visits[component_name] = component_visits.get(component_name, 0) + 1
        _component_visits.set(component_visits)

        # Track ordered component names (execution order)
        ordered_names = _ordered_component_names.get() or []
        if component_name not in ordered_names:
            ordered_names.append(component_name)
            _ordered_component_names.set(ordered_names)

        # Capture component output from span tags if available
        if span.tags:
            component_outputs = _component_outputs.get() or {}
            # Store outputs (exclude internal Haystack tags)
            filtered_output = {
                k: v for k, v in span.tags.items() if not k.startswith("haystack.")
            }
            if filtered_output:
                component_outputs[component_name] = filtered_output
                _component_outputs.set(component_outputs)

    async def _save_snapshot_from_exception(
        self,
        exception: Exception,
        context: ExecutionContext,
        component_name: str | None,
        error_dict: dict[str, str],
    ) -> None:
        """Save a snapshot from an exception if it contains Haystack snapshot data.

        Haystack automatically creates snapshots when PipelineRuntimeError or
        BreakpointException occur. This method extracts and saves those snapshots.

        Args:
            exception: The exception that was raised.
            context: The current execution context.
            component_name: Name of the component where exception occurred.
            error_dict: Dictionary containing error type and message.

        """
        # Check if exception contains a Haystack native snapshot
        # Haystack's PipelineRuntimeError and BreakpointException both have
        # a pipeline_snapshot attribute (not 'snapshot')
        haystack_snapshot = None
        if isinstance(exception, (PipelineRuntimeError, BreakpointException)):
            haystack_snapshot = getattr(exception, "pipeline_snapshot", None)
        
        if not haystack_snapshot:
            if isinstance(exception, InterruptException):
                logger.warning(
                    "Interrupt detected but no native Haystack snapshot available",
                    execution_id=context.execution_id,
                    component_name=component_name,
                )
            return

        if not self._snapshot_manager:
            return

        try:
            # Get captured component outputs and pipeline state for metadata
            component_outputs = _component_outputs.get() or {}
            pipeline_state = _pipeline_state.get() or {"completed": []}
            pipeline_inputs = _pipeline_inputs.get() or {}

            logger.info(
                "Exception contains Haystack native snapshot - saving",
                execution_id=context.execution_id,
                component_name=component_name,
                exception_type=type(exception).__name__,
            )

            # Convert PipelineSnapshot to dict for storage
            # Haystack's PipelineSnapshot has a to_dict() method
            haystack_native_snapshot = None
            if hasattr(haystack_snapshot, "to_dict"):
                haystack_native_snapshot = haystack_snapshot.to_dict()
            elif isinstance(haystack_snapshot, dict):
                haystack_native_snapshot = haystack_snapshot
            else:
                logger.warning(
                    "Snapshot object doesn't have to_dict() method",
                    execution_id=context.execution_id,
                    snapshot_type=type(haystack_snapshot).__name__,
                )
                return

            if not haystack_native_snapshot:
                return

            # Save snapshot
            success, snapshot_id = await self._snapshot_manager.create_snapshot(
                execution_id=context.execution_id,
                organization_id=context.organization_id,
                pipeline_name=context.pipeline_name,
                completed_components=pipeline_state.get("completed", []),
                component_outputs=component_outputs,
                pipeline_inputs=pipeline_inputs,
                interrupt_reason=error_dict.get("message", "interrupt"),
                claim_id=context.claim_id,
                last_completed_component=component_name,
                resumable=True,
                haystack_native_snapshot=haystack_native_snapshot,
            )

            if success:
                logger.info(
                    "Saved Haystack native snapshot from exception",
                    execution_id=context.execution_id,
                    snapshot_id=snapshot_id,
                )
            else:
                logger.error(
                    "Failed to save native snapshot from exception",
                    execution_id=context.execution_id,
                )

        except Exception as snapshot_error:
            logger.error(
                "Error saving Haystack native snapshot from exception",
                execution_id=context.execution_id,
                error=str(snapshot_error),
                exc_info=True,
            )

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

        # Initialize snapshot tracking context variables
        _component_outputs.set({})
        _pipeline_state.set({"completed": []})
        _component_visits.set({})
        _ordered_component_names.set([])
        # Attempt to seed pipeline inputs from the execution context if available.
        # Fallback to an empty dict to preserve existing behavior.
        context_inputs = getattr(context, "inputs", None)
        if isinstance(context_inputs, dict):
            _pipeline_inputs.set(context_inputs)
        else:
            _pipeline_inputs.set({})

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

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

from haystack.tracing import Span, Tracer
from library_ai_executions import ExecutionContext, ExecutionRecorder, ExecutionStatus
from library_ai_logging.logging_config import setup_logging

logger = setup_logging()

# Context variable to store the current execution context per request
_execution_context: contextvars.ContextVar[ExecutionContext | None] = (
    contextvars.ContextVar("execution_context", default=None)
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

    def __init__(self) -> None:
        """Initialize the execution tracer (should be called once at startup)."""
        super().__init__()
        self._step_counter = 0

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
        if tags:
            # Haystack passes component name as "haystack.component.name"
            # See: haystack/core/pipeline/base.py _create_component_span()
            component_name = tags.get("haystack.component.name")
            # If we have a component name, this is an actual component, not a pipeline wrapper # noqa E501
            is_component_span = component_name is not None

        # Use component_name if available, otherwise fall back to operation_name
        step_name = component_name or operation_name

        span = ExecutionSpan(step_uuid, step_name)
        execution_recorder = ExecutionRecorder(context)

        # Apply tags if provided
        if tags:
            span.set_tags(tags)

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

            try:
                loop.create_task(coro)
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

            _dispatch_recording(
                execution_recorder.record_step_completed(
                    step_uuid=step_uuid,
                    step_name=operation_name,
                    status=ExecutionStatus.FAILED,
                    error=error_dict,
                    component_name=component_name,
                ),
                "step error",
            )

            # Only set last_component_name if this step is a component (not a wrapper)
            final_component_name = component_name if is_component_span else None
            _dispatch_recording(
                execution_recorder.update_execution(
                    last_step_id=step_uuid,
                    last_step_name=operation_name,
                    nodes_passed=self._step_counter,
                    status=ExecutionStatus.FAILED,
                    last_component_name=final_component_name,
                    error=error_dict,
                ),
                "execution error update",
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
async def execution_context(context: ExecutionContext) -> Iterator[str]:
    """Async context manager for setting execution context.

    This manages both the context variable and the execution record lifecycle.

    Usage:
        context = ExecutionContext(
            organization_id="...",
            pipeline_name="...",
            claim_id="..."  # optional, for per-claim tracing
        )
        async with execution_context(context) as execution_id:
            result = await pipeline.run_async(...)

    Args:
        context: ExecutionContext for this pipeline execution.

    Yields:
        The execution ID.

    """
    # Get tracer instance from Haystack
    from haystack import tracing

    if not isinstance(tracing.tracer.actual_tracer, HaystackExecutionTracer):
        raise RuntimeError(
            "HaystackExecutionTracer not set as global tracer. "
            "Call: haystack.tracing.enable_tracing(HaystackExecutionTracer()) "
            "at application startup."
        )

    tracer_instance: HaystackExecutionTracer = tracing.tracer.actual_tracer

    # Initialize execution recording
    try:
        execution_id = await tracer_instance.initialize_execution(context)

        # Set context for this request
        token = HaystackExecutionTracer.set_context(context)

        try:
            yield execution_id
        except Exception as pipeline_error:
            # Pipeline execution failed - record the failure before re-raising
            HaystackExecutionTracer.reset_context(token)

            error_dict = {
                "type": type(pipeline_error).__name__,
                "message": str(pipeline_error),
            }

            execution_recorder = ExecutionRecorder(context)
            try:
                await execution_recorder.end_execution(
                    ExecutionStatus.FAILED,
                    error=error_dict,
                )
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

            # End execution with success status
            execution_recorder = ExecutionRecorder(context)
            try:
                await execution_recorder.end_execution(ExecutionStatus.SUCCESS)
            except Exception as e:
                logger.error(f"Failed to end execution: {e}")

    except Exception as e:
        logger.error(f"Error in execution context: {e}")
        raise

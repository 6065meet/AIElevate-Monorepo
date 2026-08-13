"""Interruptible decorator for Haystack components.

Provides graceful interrupt capability for long-running pipeline components
via Redis-based coordination.

IMPORTANT: This decorator is NOT needed for components running in traced
pipelines. The HaystackExecutionTracer automatically checks for interrupts
before each component execution. Use this decorator ONLY for:

- Custom components running outside traced pipeline context
- Non-Haystack code requiring interrupt coordination
- Unit testing interrupt behavior in isolation

For normal pipeline execution, interrupt checking is handled automatically
by the tracer's trace() method.
"""

import functools
from collections.abc import Callable
from typing import Any, TypeVar

from library_ai_logging.logging_config import setup_logging

from app.execution.interrupt_controller import InterruptController, InterruptException

logger = setup_logging()

T = TypeVar("T")


def interruptible(
    controller: InterruptController,
) -> Callable[[type[T]], type[T]]:
    """Make a Haystack component interruptible.

    Wraps the component's run method to check for interrupt signals before
    execution. When an interrupt is detected, raises InterruptException to
    trigger graceful pipeline shutdown and snapshot generation.

    NOTE: This decorator is typically NOT needed for traced pipeline components.
    The HaystackExecutionTracer automatically performs interrupt checking before
    each component execution. Use this decorator only for edge cases like custom
    components running outside traced pipelines or non-Haystack code.

    Args:
        controller: InterruptController instance for checking interrupt signals.

    Returns:
        Decorator function that wraps component classes.

    Example:
        # Only use for components outside traced pipelines
        @interruptible(controller)
        @component
        class MyComponent:
            @component.output_types(result=str)
            def run(self, data: str, execution_id: str) -> dict[str, Any]:
                return {"result": f"Processed: {data}"}

    """

    def decorator(cls: type[T]) -> type[T]:
        """Wrap the component class."""
        # Store original run method
        if not hasattr(cls, "run"):
            raise AttributeError(
                f"Class {cls.__name__} must have a 'run' method to be interruptible",
            )

        original_run = cls.run

        @functools.wraps(original_run)
        def wrapped_run(self: Any, *args: Any, **kwargs: Any) -> Any:
            """Wrap run method with interrupt checking."""
            # Extract execution_id from kwargs
            execution_id = kwargs.get("execution_id")

            if not execution_id:
                logger.warning(
                    "No execution_id provided to interruptible component - "
                    "skipping interrupt check",
                    component=cls.__name__,
                )
                return original_run(self, *args, **kwargs)

            # Check for interrupt before execution
            if controller.should_stop(execution_id):
                logger.info(
                    "Interrupt signal detected - raising InterruptException",
                    execution_id=execution_id,
                    component=cls.__name__,
                )
                raise InterruptException(
                    f"Execution {execution_id} interrupted in {cls.__name__}",
                )

            # Execute the component
            logger.debug(
                "Executing interruptible component",
                execution_id=execution_id,
                component=cls.__name__,
            )
            return original_run(self, *args, **kwargs)

        # Replace run method with wrapped version
        cls.run = wrapped_run
        return cls

    return decorator

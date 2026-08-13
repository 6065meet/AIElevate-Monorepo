"""Helpers for cooperative interrupt polling inside long-running loops."""

from __future__ import annotations

from haystack import tracing

from app.execution.interrupt_controller import InterruptException


def raise_if_interrupt_requested(checkpoint: str) -> None:
    """Raise InterruptException if the current execution has a pending stop signal.

    This is intended for long-running loops that may take a long time to reach the
    next Haystack component/span boundary.
    """
    from app.observability.context import interruption_enabled_var
    from app.observability.haystack_tracer import HaystackExecutionTracer

    tracer = getattr(tracing.tracer, "actual_tracer", None)
    if not isinstance(tracer, HaystackExecutionTracer):
        return

    context = HaystackExecutionTracer.get_context()
    if not context or not context.execution_id:
        return

    controller = tracer._interrupt_controller
    if not controller or not interruption_enabled_var.get():
        return

    try:
        if controller.should_stop(context.execution_id):
            raise InterruptException(
                f"Execution {context.execution_id} interrupted at {checkpoint}"
            )
    except Exception as exc:
        if "Redis" in type(exc).__name__:
            return
        raise

"""Shared execution-tracing context state."""

from __future__ import annotations

import contextvars
from typing import Any

from library_ai_executions import ExecutionContext

execution_context_var: contextvars.ContextVar[ExecutionContext | None] = (
    contextvars.ContextVar("execution_context", default=None)
)

interruption_enabled_var: contextvars.ContextVar[bool | None] = contextvars.ContextVar(
    "interruption_enabled", default=None
)

component_visits_var: contextvars.ContextVar[dict[str, int] | None] = (
    contextvars.ContextVar("component_visits", default=None)
)

ordered_component_names_var: contextvars.ContextVar[list[str] | None] = (
    contextvars.ContextVar("ordered_component_names", default=None)
)

component_outputs_var: contextvars.ContextVar[dict[str, Any] | None] = (
    contextvars.ContextVar("component_outputs", default=None)
)

pipeline_state_var: contextvars.ContextVar[dict[str, Any] | None] = (
    contextvars.ContextVar("pipeline_state", default=None)
)

pipeline_inputs_var: contextvars.ContextVar[dict[str, Any] | None] = (
    contextvars.ContextVar("pipeline_inputs", default=None)
)

llm_metrics_var: contextvars.ContextVar[dict[str, float | int] | None] = (
    contextvars.ContextVar("llm_metrics", default=None)
)


def reset_llm_metrics() -> contextvars.Token:
    """Start a fresh LLM metrics bucket for the current task context."""
    return llm_metrics_var.set(
        {
            "llm_calls": 0,
            "retry_count": 0,
            "retry_wait_seconds": 0.0,
        }
    )


def get_llm_metrics() -> dict[str, float | int]:
    """Return the current LLM metrics snapshot."""
    metrics = llm_metrics_var.get()
    if metrics is None:
        return {"llm_calls": 0, "retry_count": 0, "retry_wait_seconds": 0.0}
    return {
        "llm_calls": int(metrics.get("llm_calls", 0)),
        "retry_count": int(metrics.get("retry_count", 0)),
        "retry_wait_seconds": float(metrics.get("retry_wait_seconds", 0.0)),
    }


def restore_llm_metrics(token: contextvars.Token) -> None:
    """Restore the previous LLM metrics bucket for the current task context."""
    llm_metrics_var.reset(token)

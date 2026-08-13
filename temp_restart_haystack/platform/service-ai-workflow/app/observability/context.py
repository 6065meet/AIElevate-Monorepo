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

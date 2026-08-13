"""Unit tests for cooperative interrupt polling helpers."""

from types import SimpleNamespace
from unittest.mock import patch

import pytest
from haystack import tracing
from library_ai_executions import ExecutionContext

from app.execution import InterruptException
from app.execution.interrupt_checks import raise_if_interrupt_requested
from app.observability.context import interruption_enabled_var
from app.observability.haystack_tracer import HaystackExecutionTracer


def test_raise_if_interrupt_requested_noops_without_haystack_tracer():
    """No global Haystack tracer means the helper should quietly return."""
    with patch.object(tracing.tracer, "actual_tracer", SimpleNamespace()):
        raise_if_interrupt_requested("test.checkpoint")


def test_raise_if_interrupt_requested_raises_for_pending_signal():
    """A pending stop signal should surface as InterruptException."""
    tracer = HaystackExecutionTracer()
    tracer._interrupt_controller = SimpleNamespace(should_stop=lambda _exec_id: True)
    token = HaystackExecutionTracer.set_context(
        ExecutionContext(
            execution_id="exec-123",
            organization_id="org-1",
            pipeline_name="test-pipeline",
        )
    )
    interrupt_token = interruption_enabled_var.set(True)

    try:
        with (
            patch.object(tracing.tracer, "actual_tracer", tracer),
            pytest.raises(InterruptException, match="Execution exec-123 interrupted"),
        ):
            raise_if_interrupt_requested("test.checkpoint")
    finally:
        interruption_enabled_var.reset(interrupt_token)
        HaystackExecutionTracer.reset_context(token)


def test_raise_if_interrupt_requested_swallows_redis_errors():
    """Redis availability problems should not fail the running component."""

    class FakeRedisError(Exception):
        pass

    tracer = HaystackExecutionTracer()

    def _raise(_exec_id):
        raise FakeRedisError("redis unavailable")

    tracer._interrupt_controller = SimpleNamespace(should_stop=_raise)
    token = HaystackExecutionTracer.set_context(
        ExecutionContext(
            execution_id="exec-123",
            organization_id="org-1",
            pipeline_name="test-pipeline",
        )
    )
    interrupt_token = interruption_enabled_var.set(True)

    try:
        with patch.object(tracing.tracer, "actual_tracer", tracer):
            raise_if_interrupt_requested("test.checkpoint")
    finally:
        interruption_enabled_var.reset(interrupt_token)
        HaystackExecutionTracer.reset_context(token)

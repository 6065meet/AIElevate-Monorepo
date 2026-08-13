"""Test ExecutionContext context variable management in haystack_tracer."""

from unittest.mock import AsyncMock

import pytest
from library_ai_executions import ExecutionContext, ExecutionRecorder

from app.observability import ExecutionSpan, HaystackExecutionTracer


@pytest.fixture
def mock_execution_context():
    """Create a mock ExecutionContext."""
    return ExecutionContext(
        execution_id="test-exec-123",
        organization_id="org-456",
        pipeline_name="test-pipeline",
    )


@pytest.fixture
def mock_recorder():
    """Create a mock ExecutionRecorder."""
    recorder = AsyncMock(spec=ExecutionRecorder)
    recorder.initialize = AsyncMock()
    recorder.update_status = AsyncMock()
    recorder.add_step = AsyncMock()
    return recorder


def test_set_and_get_context():
    """Test setting and getting execution context."""
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)
    assert HaystackExecutionTracer.get_context() == ctx
    HaystackExecutionTracer.reset_context(token)


def test_reset_context_clears_value():
    """Test that reset_context clears the context."""
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )
    token = HaystackExecutionTracer.set_context(ctx)
    HaystackExecutionTracer.reset_context(token)
    assert HaystackExecutionTracer.get_context() is None


def test_context_variable_isolation():
    """Test that context variables are properly isolated."""
    ctx1 = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="pipeline-1",
    )
    ctx2 = ExecutionContext(
        execution_id="exec-2",
        organization_id="org-2",
        pipeline_name="pipeline-2",
    )

    token1 = HaystackExecutionTracer.set_context(ctx1)
    token2 = HaystackExecutionTracer.set_context(ctx2)

    # ctx2 should be current
    assert HaystackExecutionTracer.get_context() == ctx2

    # Reset ctx2, ctx1 should be current
    HaystackExecutionTracer.reset_context(token2)
    assert HaystackExecutionTracer.get_context() == ctx1

    # Reset ctx1
    HaystackExecutionTracer.reset_context(token1)
    assert HaystackExecutionTracer.get_context() is None


def test_get_context_returns_none_when_not_set():
    """Test that get_context returns None when no context is set."""
    HaystackExecutionTracer.reset_context(
        HaystackExecutionTracer.set_context(None) or None
    )
    assert HaystackExecutionTracer.get_context() is None


def test_execution_span_initialization():
    """Test ExecutionSpan initialization."""
    span = ExecutionSpan("step-123", "process_claim")
    assert span.step_uuid == "step-123"
    assert span.step_name == "process_claim"
    assert span.tags == {}


def test_execution_span_set_tag():
    """Test ExecutionSpan set_tag method."""
    span = ExecutionSpan("step-123", "process_claim")
    span.set_tag("status", "started")
    assert span.tags["status"] == "started"


def test_execution_span_set_tags():
    """Test ExecutionSpan set_tags method."""
    span = ExecutionSpan("step-123", "process_claim")
    tags = {"status": "started", "component": "claim_processor"}
    span.set_tags(tags)
    assert span.tags == tags


def test_execution_span_set_tags_updates_existing():
    """Test ExecutionSpan set_tags updates existing tags."""
    span = ExecutionSpan("step-123", "process_claim")
    span.set_tag("status", "started")
    span.set_tags({"status": "completed", "duration": "100ms"})
    assert span.tags["status"] == "completed"
    assert span.tags["duration"] == "100ms"


def test_execution_span_multiple_tags():
    """Test ExecutionSpan with multiple tags."""
    span = ExecutionSpan("step-123", "process_claim")
    span.set_tag("key1", "value1")
    span.set_tag("key2", "value2")
    span.set_tag("key3", "value3")
    assert len(span.tags) == 3
    assert span.tags["key1"] == "value1"
    assert span.tags["key2"] == "value2"
    assert span.tags["key3"] == "value3"

"""Integration tests for execution_context usage in pipeline endpoints."""

from unittest.mock import AsyncMock, patch

import pytest
from haystack import tracing
from library_ai_executions import ExecutionContext, ExecutionRecorder, ExecutionStatus

from app.observability import HaystackExecutionTracer, execution_context
from app.pipelines.denied_claims_remediation.phase2 import (
    FailureLimitExceededInterrupt,
)


@pytest.fixture
def mock_execution_recorder():
    """Provide a mock ExecutionRecorder."""
    recorder = AsyncMock(spec=ExecutionRecorder)
    recorder.initialize = AsyncMock()
    recorder.update_status = AsyncMock()
    recorder.add_step = AsyncMock()
    return recorder


@pytest.fixture
def setup_global_tracer():
    """Set up the global Haystack tracer for tests."""
    tracer = HaystackExecutionTracer()
    tracing.enable_tracing(tracer)
    yield tracer
    # Cleanup after test
    tracing.disable_tracing()


def test_context_set_and_reset():
    """Test that HaystackExecutionTracer context management works."""
    ctx = ExecutionContext(
        execution_id="exec-123",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    token = HaystackExecutionTracer.set_context(ctx)
    assert HaystackExecutionTracer.get_context() == ctx

    HaystackExecutionTracer.reset_context(token)
    assert HaystackExecutionTracer.get_context() is None


@pytest.mark.asyncio
async def test_execution_context_usage(setup_global_tracer):
    """Test that execution_context properly manages ExecutionContext."""
    ctx = ExecutionContext(
        execution_id="exec-123",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    with patch("app.observability.haystack_tracer.ExecutionRecorder") as mock_cls:
        mock_recorder = AsyncMock()
        mock_cls.return_value = mock_recorder
        async with execution_context(ctx):
            # Verify context is set
            assert HaystackExecutionTracer.get_context() == ctx

    # Verify context is cleared after exit
    assert HaystackExecutionTracer.get_context() is None


@pytest.mark.asyncio
async def test_execution_context_initialize_is_called(setup_global_tracer):
    """Test that execution_context calls initialize on the recorder."""
    ctx = ExecutionContext(
        execution_id="exec-123",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    with patch("app.observability.haystack_tracer.ExecutionRecorder") as mock_cls:
        mock_recorder = AsyncMock()
        mock_cls.return_value = mock_recorder
        async with execution_context(ctx):
            # Context should be set and accessible
            current_ctx = HaystackExecutionTracer.get_context()
            assert current_ctx is not None
            assert current_ctx.execution_id == "exec-123"


@pytest.mark.asyncio
async def test_execution_context_error_handling(setup_global_tracer):
    """Test that execution_context handles errors properly."""
    ctx = ExecutionContext(
        execution_id="exec-123",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    test_error = RuntimeError("Pipeline execution failed")

    with patch("app.observability.haystack_tracer.ExecutionRecorder") as mock_cls:
        mock_recorder = AsyncMock()
        mock_cls.return_value = mock_recorder
        with pytest.raises(RuntimeError):
            async with execution_context(ctx):
                raise test_error

    # Verify context is cleared even after error
    assert HaystackExecutionTracer.get_context() is None


@pytest.mark.asyncio
async def test_failure_limit_status_progresses_to_interrupted(setup_global_tracer):
    """The failure-limit interrupt should persist request and terminal statuses."""
    ctx = ExecutionContext(
        execution_id="exec-failure-limit",
        organization_id="org-1",
        pipeline_name="denied_claims_remediation",
    )

    with patch("app.observability.haystack_tracer.ExecutionRecorder") as mock_cls:
        mock_recorder = AsyncMock()
        mock_cls.return_value = mock_recorder

        with pytest.raises(FailureLimitExceededInterrupt):
            async with execution_context(ctx):
                await setup_global_tracer._queue_execution_update(
                    mock_recorder,
                    ctx.execution_id,
                    status=ExecutionStatus.INTERRUPT_REQUESTED,
                    force=True,
                )
                raise FailureLimitExceededInterrupt("failure limit exceeded")

    statuses = [
        call.kwargs.get("status")
        for call in mock_recorder.update_execution.await_args_list
        if call.kwargs.get("status") is not None
    ]
    assert ExecutionStatus.INTERRUPT_REQUESTED in statuses
    mock_recorder.end_execution.assert_awaited_once_with(ExecutionStatus.INTERRUPTED)


@pytest.mark.asyncio
async def test_concurrent_execution_contexts_isolated(setup_global_tracer):
    """Test that concurrent executions maintain isolated contexts."""
    import asyncio

    results = []

    async def run_execution(exec_id):
        ctx = ExecutionContext(
            execution_id=exec_id,
            organization_id="org-1",
            pipeline_name=f"pipeline-{exec_id}",
        )

        async with execution_context(ctx):
            # Record the execution_id we see
            current_ctx = HaystackExecutionTracer.get_context()
            results.append(current_ctx.execution_id)
            # Simulate some work
            await asyncio.sleep(0.01)

    with patch("app.observability.haystack_tracer.ExecutionRecorder") as mock_cls:
        mock_recorder = AsyncMock()
        mock_cls.return_value = mock_recorder
        # Run two concurrent executions
        await asyncio.gather(run_execution("exec-1"), run_execution("exec-2"))

    # Verify both execution IDs were recorded
    assert len(results) == 2
    assert "exec-1" in results
    assert "exec-2" in results
    # Verify no context leakage after execution
    assert HaystackExecutionTracer.get_context() is None


@pytest.mark.asyncio
async def test_execution_context_without_tracer_raises_error():
    """Test that execution_context raises error when tracer not configured."""
    ctx = ExecutionContext(
        execution_id="exec-123",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    # Ensure tracing is disabled
    tracing.disable_tracing()

    with pytest.raises(
        RuntimeError, match="HaystackExecutionTracer not set as global tracer"
    ):
        async with execution_context(ctx):
            pass


@pytest.mark.asyncio
async def test_execution_context_initializes_execution(setup_global_tracer):
    """Test that execution_context calls initialize_execution."""
    ctx = ExecutionContext(
        execution_id=None,
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    with patch(
        "app.observability.haystack_tracer.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.start_execution.return_value = "new-exec-123"
        mock_recorder.end_execution = AsyncMock()
        mock_recorder_class.return_value = mock_recorder

        async with execution_context(ctx) as execution_id:
            assert execution_id == "new-exec-123"


@pytest.mark.asyncio
async def test_execution_context_calls_end_execution(setup_global_tracer):
    """Test that execution_context calls end_execution on completion."""
    ctx = ExecutionContext(
        execution_id="exec-123",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    with patch(
        "app.observability.haystack_tracer.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.end_execution = AsyncMock()
        mock_recorder_class.return_value = mock_recorder

        async with execution_context(ctx):
            pass

        mock_recorder.end_execution.assert_called_once_with(ExecutionStatus.SUCCESS)


@pytest.mark.asyncio
async def test_execution_context_partial_success_when_errored_steps(
    setup_global_tracer,
):
    """end_execution is called with PARTIAL_SUCCESS when errored steps exist.

    Covers the case where the tracer has recorded step failures mid-run but
    the pipeline itself completed without raising.
    """
    ctx = ExecutionContext(
        execution_id="exec-partial",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    with patch(
        "app.observability.haystack_tracer.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.end_execution = AsyncMock()
        mock_recorder_class.return_value = mock_recorder

        async with execution_context(ctx):
            # Simulate the tracer having recorded a step failure mid-run.
            setup_global_tracer._errored_steps_by_execution["exec-partial"] = [
                "step-failed-1"
            ]

        mock_recorder.end_execution.assert_called_once_with(
            ExecutionStatus.PARTIAL_SUCCESS,
            errors={"count": 1, "errored_steps": ["step-failed-1"]},
        )


@pytest.mark.asyncio
async def test_execution_context_success_when_no_errored_steps(setup_global_tracer):
    """end_execution is called with SUCCESS when no errored steps are tracked.

    Errors on a different execution ID must not affect the current one.
    """
    ctx = ExecutionContext(
        execution_id="exec-clean",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    with patch(
        "app.observability.haystack_tracer.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.end_execution = AsyncMock()
        mock_recorder_class.return_value = mock_recorder

        # Errored steps for a *different* execution should not affect this one.
        setup_global_tracer._errored_steps_by_execution["exec-other"] = ["step-x"]

        async with execution_context(ctx):
            pass

        mock_recorder.end_execution.assert_called_once_with(ExecutionStatus.SUCCESS)


@pytest.mark.asyncio
async def test_execution_context_late_interrupt_becomes_interrupted(
    setup_global_tracer,
):
    """A persisted interrupt request should win over the success path."""
    ctx = ExecutionContext(
        execution_id="exec-interrupt-requested",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    with patch(
        "app.observability.haystack_tracer.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.end_execution = AsyncMock()
        mock_recorder.data_client.get_doc_properties.return_value = {
            "properties": {"status": "interrupt_requested"}
        }
        mock_recorder_class.return_value = mock_recorder

        async with execution_context(ctx):
            pass

        mock_recorder.end_execution.assert_called_once_with(ExecutionStatus.INTERRUPTED)


@pytest.mark.asyncio
async def test_execution_context_persisted_failed_status_wins(setup_global_tracer):
    """A persisted failed status should win over the normal success path."""
    ctx = ExecutionContext(
        execution_id="exec-failed-status",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    with patch(
        "app.observability.haystack_tracer.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.end_execution = AsyncMock()
        mock_recorder.data_client.get_doc_properties.return_value = {
            "properties": {"status": "failed"}
        }
        mock_recorder_class.return_value = mock_recorder

        async with execution_context(ctx):
            pass

        mock_recorder.end_execution.assert_called_once_with(ExecutionStatus.FAILED)


@pytest.mark.asyncio
async def test_execution_context_failed_hint_wins_without_midrun_failed_status(
    setup_global_tracer,
):
    """A tracer final-status hint should resolve to FAILED only at finalization."""
    ctx = ExecutionContext(
        execution_id="exec-failed-hint",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    with patch(
        "app.observability.haystack_tracer.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.end_execution = AsyncMock()
        mock_recorder_class.return_value = mock_recorder

        async with execution_context(ctx):
            setup_global_tracer.set_final_status_hint(
                "exec-failed-hint", ExecutionStatus.FAILED
            )

        mock_recorder.end_execution.assert_called_once_with(ExecutionStatus.FAILED)


@pytest.mark.asyncio
async def test_execution_context_end_execution_error_handling(setup_global_tracer):
    """Test that execution_context handles end_execution errors."""
    ctx = ExecutionContext(
        execution_id="exec-123",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    with patch(
        "app.observability.haystack_tracer.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.end_execution.side_effect = RuntimeError(
            "Failed to end execution"
        )
        mock_recorder_class.return_value = mock_recorder

        # Should not raise, should log error
        async with execution_context(ctx):
            pass

        mock_recorder.end_execution.assert_called_once()


@pytest.mark.asyncio
async def test_execution_context_initialize_error_propagates(setup_global_tracer):
    """Test that initialization errors are propagated."""
    ctx = ExecutionContext(
        execution_id=None,
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    with patch(
        "app.observability.haystack_tracer.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder.start_execution.side_effect = RuntimeError(
            "Failed to start execution"
        )
        mock_recorder_class.return_value = mock_recorder

        with pytest.raises(RuntimeError, match="Failed to start execution"):
            async with execution_context(ctx):
                pass


@pytest.mark.asyncio
async def test_execution_context_clears_context_on_error(setup_global_tracer):
    """Test that execution_context clears context even when user code raises."""
    ctx = ExecutionContext(
        execution_id="exec-123",
        organization_id="org-1",
        pipeline_name="test-pipeline",
    )

    with patch(
        "app.observability.haystack_tracer.ExecutionRecorder"
    ) as mock_recorder_class:
        mock_recorder = AsyncMock()
        mock_recorder_class.return_value = mock_recorder

        try:
            async with execution_context(ctx):
                raise ValueError("User code error")
        except ValueError:
            pass

        # Context should be cleared
        assert HaystackExecutionTracer.get_context() is None

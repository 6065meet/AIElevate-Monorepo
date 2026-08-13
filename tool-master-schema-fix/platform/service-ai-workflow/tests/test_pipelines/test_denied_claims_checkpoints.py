"""Tests for denied-claims phase-2 checkpoint recording."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest
from library_ai_executions import ExecutionContext, ExecutionStatus, ExecutionStepStatus

from app.observability.haystack_tracer import HaystackExecutionTracer
from app.pipelines.denied_claims_remediation.checkpoints import Phase2CheckpointRecorder


@pytest.mark.asyncio
async def test_failed_checkpoint_keeps_execution_running_with_tracer():
    """Failed non-terminal checkpoints should not flip execution to failed."""
    context = ExecutionContext(
        execution_id="exec-123",
        organization_id="org-1",
        pipeline_name="denied_claims_remediation",
    )
    mock_execution_recorder = AsyncMock()
    mock_tracer = HaystackExecutionTracer()
    mock_tracer.record_terminal_step = AsyncMock()
    mock_tracer._step_counters = {}

    with (
        patch(
            "app.pipelines.denied_claims_remediation.checkpoints.HaystackExecutionTracer.get_context",
            return_value=context,
        ),
        patch(
            "app.pipelines.denied_claims_remediation.checkpoints.ExecutionRecorder",
            return_value=mock_execution_recorder,
        ),
        patch(
            "haystack.tracing.tracer",
            SimpleNamespace(actual_tracer=mock_tracer),
        ),
    ):
        recorder = Phase2CheckpointRecorder.from_current_context()
        await recorder.record(
            "phase2_page_1_chunk_1_processed",
            "Chunk failed but phase 2 continues",
            status=ExecutionStepStatus.FAILED,
            error={"type": "ChunkProcessingFailure", "message": "claim-1"},
        )

    mock_tracer.record_terminal_step.assert_awaited_once()
    assert (
        mock_tracer.record_terminal_step.await_args.kwargs["execution_status"]
        == ExecutionStatus.RUNNING
    )
    assert mock_tracer.record_terminal_step.await_args.kwargs["error_count"] is None


@pytest.mark.asyncio
async def test_checkpoint_does_not_reset_concurrent_span_node_count():
    """Phase-two checkpoints must advance the live count instead of resetting it."""
    context = ExecutionContext(
        execution_id="exec-concurrent",
        organization_id="org-1",
        pipeline_name="denied_claims_remediation",
    )
    mock_execution_recorder = AsyncMock()
    mock_tracer = HaystackExecutionTracer()
    mock_tracer.record_terminal_step = AsyncMock()
    mock_tracer._step_counters = {"exec-concurrent": 10}

    with (
        patch(
            "app.pipelines.denied_claims_remediation.checkpoints.HaystackExecutionTracer.get_context",
            return_value=context,
        ),
        patch(
            "app.pipelines.denied_claims_remediation.checkpoints.ExecutionRecorder",
            return_value=mock_execution_recorder,
        ),
        patch(
            "haystack.tracing.tracer",
            SimpleNamespace(actual_tracer=mock_tracer),
        ),
    ):
        recorder = Phase2CheckpointRecorder.from_current_context()
        mock_tracer._step_counters["exec-concurrent"] = 25
        await recorder.record("phase2_checkpoint", "Concurrent checkpoint")

    assert mock_tracer._step_counters["exec-concurrent"] == 26

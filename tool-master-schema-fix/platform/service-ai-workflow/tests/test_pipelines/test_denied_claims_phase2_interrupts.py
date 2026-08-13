"""Tests for phase-2 interrupt handling."""

from __future__ import annotations

import asyncio
from datetime import datetime
from unittest.mock import AsyncMock, MagicMock

import pytest
from haystack import tracing
from library_ai_executions import ExecutionStatus, ExecutionStepStatus

from app.execution import InterruptException
from app.models.denied_claims import StoredClaim
from app.observability import ExecutionContext, HaystackExecutionTracer
from app.pipelines.denied_claims_remediation.phase2 import (
    FailureLimitExceededInterrupt,
    _mark_execution_as_partially_successful,
    run_phase2,
)


@pytest.mark.asyncio
async def test_run_phase2_marks_in_progress_claim_failed_on_interrupt():
    """An interrupted in-flight claim should be marked failed."""
    claim = StoredClaim(
        claim_id="claim-1",
        trans_id="trans-1",
        claim_create_timestamp=datetime.now(),
        denial_timestamp=datetime.now(),
        org_id="org-1",
    )
    claim.es_doc_id = "doc-1"

    retriever = MagicMock()
    retriever.run_async = AsyncMock(
        return_value={"claims": [claim], "has_more": False, "total_count": 1}
    )
    processor = MagicMock()
    processor.run_async = AsyncMock(side_effect=InterruptException("stop now"))
    status_updater = MagicMock()
    status_updater.run_async = AsyncMock(return_value={"success": True})
    checkpoint_recorder = MagicMock()
    checkpoint_recorder.record = AsyncMock()

    with pytest.raises(InterruptException, match="stop now"):
        await run_phase2(
            org_id="org-1",
            connection_id="conn-1",
            is_notes="false",
            max_concurrent=1,
            batch_size=10,
            retriever=retriever,
            processor_factory=lambda: processor,
            status_updater_factory=lambda: status_updater,
            checkpoint_recorder=checkpoint_recorder,
        )

    assert status_updater.run_async.await_count == 2
    first_call = status_updater.run_async.await_args_list[0]
    second_call = status_updater.run_async.await_args_list[1]
    assert first_call.kwargs["status"] == "in_progress"
    assert second_call.kwargs["status"] == "failed"
    assert second_call.kwargs["error"] == "Claim processing was interrupted."


@pytest.mark.asyncio
async def test_run_phase2_interrupts_when_failure_limit_reached(monkeypatch):
    """Phase 2 should interrupt once cumulative failures reach the limit."""
    monkeypatch.setattr(
        "app.pipelines.denied_claims_remediation.phase2.settings.PIPELINE_MAX_FAILURES",
        2,
    )

    claims = [
        StoredClaim(
            claim_id=f"claim-{idx}",
            trans_id=f"trans-{idx}",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org-1",
        )
        for idx in range(1, 3)
    ]
    for idx, claim in enumerate(claims, start=1):
        claim.es_doc_id = f"doc-{idx}"

    retriever = MagicMock()
    retriever.run_async = AsyncMock(
        return_value={"claims": claims, "has_more": False, "total_count": 2}
    )
    processor = MagicMock()
    processor.run_async = AsyncMock(
        side_effect=[RuntimeError("dependency down"), RuntimeError("dependency down")]
    )
    status_updater = MagicMock()
    status_updater.run_async = AsyncMock(return_value={"success": True})
    checkpoint_recorder = MagicMock()
    checkpoint_recorder.record = AsyncMock()

    with pytest.raises(
        FailureLimitExceededInterrupt, match="failure limit exceeded"
    ) as exc_info:
        await run_phase2(
            org_id="org-1",
            connection_id="conn-1",
            is_notes="false",
            max_concurrent=2,
            batch_size=10,
            retriever=retriever,
            processor_factory=lambda: processor,
            status_updater_factory=lambda: status_updater,
            checkpoint_recorder=checkpoint_recorder,
        )

    assert "failed_claims=2" in str(exc_info.value)
    assert checkpoint_recorder.record.await_args_list[-1].args[0] == (
        "phase2_failure_limit_exceeded"
    )
    assert checkpoint_recorder.record.await_args_list[-1].kwargs["status"] == (
        ExecutionStepStatus.FAILED
    )
    assert (
        checkpoint_recorder.record.await_args_list[-1].kwargs["execution_status"]
        == ExecutionStatus.INTERRUPT_REQUESTED
    )


@pytest.mark.asyncio
async def test_run_phase2_interrupts_when_returned_failures_reach_limit(monkeypatch):
    """Returned failed statuses should count toward the failure-limit interrupt."""
    monkeypatch.setattr(
        "app.pipelines.denied_claims_remediation.phase2.settings.PIPELINE_MAX_FAILURES",
        2,
    )

    claims = [
        StoredClaim(
            claim_id=f"claim-{idx}",
            trans_id=f"trans-{idx}",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org-1",
        )
        for idx in range(1, 3)
    ]
    for idx, claim in enumerate(claims, start=1):
        claim.es_doc_id = f"doc-{idx}"

    retriever = MagicMock()
    retriever.run_async = AsyncMock(
        return_value={"claims": claims, "has_more": False, "total_count": 2}
    )
    processor = MagicMock()
    processor.run_async = AsyncMock(
        side_effect=[
            {
                "claim_id": "claim-1",
                "status": "failed",
                "error": "master schema failed",
            },
            {
                "claim_id": "claim-2",
                "status": "failed",
                "error": "master schema failed",
            },
        ]
    )
    status_updater = MagicMock()
    status_updater.run_async = AsyncMock(return_value={"success": True})
    checkpoint_recorder = MagicMock()
    checkpoint_recorder.record = AsyncMock()

    with pytest.raises(
        FailureLimitExceededInterrupt, match="failure limit exceeded"
    ) as exc_info:
        await run_phase2(
            org_id="org-1",
            connection_id="conn-1",
            is_notes="false",
            max_concurrent=2,
            batch_size=10,
            retriever=retriever,
            processor_factory=lambda: processor,
            status_updater_factory=lambda: status_updater,
            checkpoint_recorder=checkpoint_recorder,
        )

    assert "failed_claims=2" in str(exc_info.value)
    assert checkpoint_recorder.record.await_args_list[-1].args[0] == (
        "phase2_failure_limit_exceeded"
    )


@pytest.mark.asyncio
async def test_run_phase2_allows_failures_below_limit(monkeypatch):
    """Phase 2 should return normally when failures stay below the limit."""
    monkeypatch.setattr(
        "app.pipelines.denied_claims_remediation.phase2.settings.PIPELINE_MAX_FAILURES",
        3,
    )

    claims = [
        StoredClaim(
            claim_id=f"claim-{idx}",
            trans_id=f"trans-{idx}",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org-1",
        )
        for idx in range(1, 3)
    ]
    for idx, claim in enumerate(claims, start=1):
        claim.es_doc_id = f"doc-{idx}"

    retriever = MagicMock()
    retriever.run_async = AsyncMock(
        return_value={"claims": claims, "has_more": False, "total_count": 2}
    )
    processor = MagicMock()
    processor.run_async = AsyncMock(
        side_effect=[RuntimeError("dependency down"), RuntimeError("dependency down")]
    )
    status_updater = MagicMock()
    status_updater.run_async = AsyncMock(return_value={"success": True})
    checkpoint_recorder = MagicMock()
    checkpoint_recorder.record = AsyncMock()

    result = await run_phase2(
        org_id="org-1",
        connection_id="conn-1",
        is_notes="false",
        max_concurrent=2,
        batch_size=10,
        retriever=retriever,
        processor_factory=lambda: processor,
        status_updater_factory=lambda: status_updater,
        checkpoint_recorder=checkpoint_recorder,
    )

    assert result.processed_claims == 2
    assert result.successful_claims == 0
    assert result.failed_claims == 2
    assert all(
        call.args[0] != "phase2_failure_limit_exceeded"
        for call in checkpoint_recorder.record.await_args_list
    )


def test_mark_execution_partial_success_does_not_append_claim_id_as_errored_step():
    """Handled claim failures should not synthesize errored step IDs from claims."""
    tracer = HaystackExecutionTracer()
    tracing.enable_tracing(tracer)
    ctx = ExecutionContext(
        execution_id="exec-1",
        organization_id="org-1",
        pipeline_name="denied_claims_remediation",
        claim_id="claim-1",
    )
    token = HaystackExecutionTracer.set_context(ctx)

    try:
        _mark_execution_as_partially_successful()
    finally:
        HaystackExecutionTracer.reset_context(token)
        tracing.disable_tracing()

    assert tracer._errored_steps_by_execution.get("exec-1") is None
    assert tracer.get_final_status_hint("exec-1") == ExecutionStatus.PARTIAL_SUCCESS


@pytest.mark.asyncio
async def test_run_phase2_stops_after_active_batch_at_failure_limit(monkeypatch):
    """The failsafe should finish the active batch and skip remaining claims."""
    monkeypatch.setattr(
        "app.pipelines.denied_claims_remediation.phase2.settings.PIPELINE_MAX_FAILURES",
        1,
    )

    claims = [
        StoredClaim(
            claim_id=f"claim-{idx}",
            trans_id=f"trans-{idx}",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org-1",
        )
        for idx in range(1, 6)
    ]
    for idx, claim in enumerate(claims, start=1):
        claim.es_doc_id = f"doc-{idx}"

    both_started = asyncio.Event()
    started_claims: list[str] = []

    async def process_claim(*, claim, **_kwargs):
        started_claims.append(claim.claim_id)
        if len(started_claims) == 2:
            both_started.set()
        await both_started.wait()
        if claim.claim_id == "claim-1":
            raise RuntimeError("dependency down")
        return {"claim_id": claim.claim_id, "status": "completed"}

    retriever = MagicMock()
    retriever.run_async = AsyncMock(
        return_value={"claims": claims, "has_more": False, "total_count": len(claims)}
    )
    processor = MagicMock()
    processor.run_async = AsyncMock(side_effect=process_claim)
    status_updater = MagicMock()
    status_updater.run_async = AsyncMock(return_value={"success": True})
    checkpoint_recorder = MagicMock()
    checkpoint_recorder.record = AsyncMock()

    with pytest.raises(
        FailureLimitExceededInterrupt,
        match="failed_claims=1, limit=1",
    ):
        await run_phase2(
            org_id="org-1",
            connection_id="conn-1",
            is_notes="false",
            max_concurrent=2,
            batch_size=10,
            retriever=retriever,
            processor_factory=lambda: processor,
            status_updater_factory=lambda: status_updater,
            checkpoint_recorder=checkpoint_recorder,
        )

    assert started_claims == ["claim-1", "claim-2"]
    assert processor.run_async.await_count == 2
    assert all(
        call.kwargs.get("status") != "not_started"
        for call in status_updater.run_async.await_args_list
    )

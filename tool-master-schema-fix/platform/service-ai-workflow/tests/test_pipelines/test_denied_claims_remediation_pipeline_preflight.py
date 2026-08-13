"""Focused tests for denied-claims remediation preflight gates."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException

from app.pipelines.denied_claims_remediation.phase2 import (
    FailureLimitExceededInterrupt,
)
from app.pipelines.denied_claims_remediation.pipeline import (
    DeniedClaimsRemediationPipeline,
)


def _complete_phase1_result() -> dict[str, object]:
    """Return a phase-1 result that satisfies the enqueue-completeness guard."""
    phase1_claim = {"claim_id": "phase1-claim"}
    return {
        "claims_presence_gate": {"has_claims": True},
        "existing_claims_filter": {"filtered_claims": [phase1_claim]},
        "claim_processing": {"stored_claims": [phase1_claim]},
    }


@pytest.mark.asyncio
@patch(
    "app.pipelines.denied_claims_remediation.pipeline.require_icd10_corpus_ready",
    new_callable=AsyncMock,
)
@patch(
    "app.pipelines.denied_claims_remediation.pipeline.feature_flag_service.get_variation_detail",
    new_callable=AsyncMock,
)
async def test_verify_icd10_corpus_exists_returns_none_when_enhanced_flag_disabled(
    mock_get_variation_detail,
    mock_require_icd10_corpus_ready,
):
    """Skip ICD-10 preflight when the enhanced single-claim path is disabled."""
    mock_get_variation_detail.return_value = {"value": False}
    pipeline = DeniedClaimsRemediationPipeline()

    result = await pipeline._verify_icd10_corpus_exists(
        execution_id="exec-1",
        start_time=0.0,
    )

    assert result is None
    mock_require_icd10_corpus_ready.assert_not_awaited()


@pytest.mark.asyncio
@patch(
    "app.pipelines.denied_claims_remediation.pipeline.require_icd10_corpus_ready",
    new_callable=AsyncMock,
)
@patch(
    "app.pipelines.denied_claims_remediation.pipeline.feature_flag_service.get_variation_detail",
    new_callable=AsyncMock,
)
async def test_verify_icd10_corpus_exists_returns_failure_response_on_422(
    mock_get_variation_detail,
    mock_require_icd10_corpus_ready,
):
    """Return a single failed preflight response when ICD-10 corpus is unavailable."""
    mock_get_variation_detail.return_value = {"value": True}
    mock_require_icd10_corpus_ready.side_effect = HTTPException(
        status_code=422,
        detail="ICD-10 corpus for fiscal year 2025 has not been built.",
    )
    pipeline = DeniedClaimsRemediationPipeline()

    result = await pipeline._verify_icd10_corpus_exists(
        execution_id="exec-1",
        start_time=0.0,
    )

    assert result is not None
    assert result["status"] == "failed"
    assert "ICD-10 corpus for fiscal year 2025 has not been built." in result["message"]
    mock_require_icd10_corpus_ready.assert_awaited_once()


@pytest.mark.asyncio
@patch(
    "app.pipelines.denied_claims_remediation.pipeline.run_phase1",
    new_callable=AsyncMock,
)
@patch(
    "app.pipelines.denied_claims_remediation.pipeline.require_icd10_corpus_ready",
    new_callable=AsyncMock,
)
@patch(
    "app.pipelines.denied_claims_remediation.pipeline.feature_flag_service.get_variation_detail",
    new_callable=AsyncMock,
)
async def test_run_short_circuits_before_phase1_when_icd10_preflight_fails(
    mock_get_variation_detail,
    mock_require_icd10_corpus_ready,
    mock_run_phase1,
):
    """Abort the pipeline once when ICD-10 preflight fails."""
    mock_get_variation_detail.return_value = {"value": True}
    mock_require_icd10_corpus_ready.side_effect = HTTPException(
        status_code=422,
        detail="ICD-10 corpus for fiscal year 2025 has not been built.",
    )
    pipeline = DeniedClaimsRemediationPipeline()
    pipeline._verify_connection_exists = AsyncMock(return_value=None)

    recorder = SimpleNamespace(
        execution_id="exec-1",
        record=AsyncMock(),
    )
    with patch(
        "app.pipelines.denied_claims_remediation.pipeline.Phase2CheckpointRecorder.from_current_context",
        return_value=recorder,
    ):
        result = await pipeline.run(
            connection_id="conn-1",
            org_id="org-1",
        )

    assert result["status"] == "failed"
    assert "ICD-10 corpus for fiscal year 2025 has not been built." in result["message"]
    mock_run_phase1.assert_not_awaited()


@pytest.mark.asyncio
@patch(
    "app.pipelines.denied_claims_remediation.pipeline.run_phase2",
    new_callable=AsyncMock,
)
@patch(
    "app.pipelines.denied_claims_remediation.pipeline.run_phase1",
    new_callable=AsyncMock,
)
async def test_run_reraises_failure_limit_interrupt(
    mock_run_phase1,
    mock_run_phase2,
):
    """Failure-limit interrupts should propagate through the outer pipeline run."""
    mock_run_phase1.return_value = _complete_phase1_result()
    mock_run_phase2.side_effect = FailureLimitExceededInterrupt(
        "failure limit exceeded (failed_claims=100, limit=100)"
    )

    pipeline = DeniedClaimsRemediationPipeline()
    pipeline._verify_connection_exists = AsyncMock(return_value=None)
    pipeline._verify_icd10_corpus_exists = AsyncMock(return_value=None)

    recorder = SimpleNamespace(
        execution_id="exec-1",
        record=AsyncMock(),
    )
    update_last_processed = AsyncMock()
    mock_package_api = SimpleNamespace(
        ClaimProcessingElasticRetrieverNode=lambda: object(),
        unified_claim_processor=SimpleNamespace(
            UnifiedClaimProcessor=lambda: object(),
        ),
        ClaimProcessingStatusElasticUpdateNode=lambda: object(),
        HaystackExecutionTracer=object,
        ExecutionRecorder=object,
    )

    with (
        patch(
            "app.pipelines.denied_claims_remediation.pipeline._package_api",
            return_value=mock_package_api,
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.Phase2CheckpointRecorder.from_current_context",
            return_value=recorder,
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline._update_connection_last_processed",
            update_last_processed,
        ),
        pytest.raises(FailureLimitExceededInterrupt, match="failure limit exceeded"),
    ):
        await pipeline.run(
            connection_id="conn-1",
            org_id="org-1",
        )

    assert all(
        call.args[0] != "phase2_failed" for call in recorder.record.await_args_list
    )
    update_last_processed.assert_not_awaited()

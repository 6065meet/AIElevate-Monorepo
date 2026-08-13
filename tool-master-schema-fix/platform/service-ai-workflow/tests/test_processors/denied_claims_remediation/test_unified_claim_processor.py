"""Tests for UnifiedClaimProcessor and its sub-components.

Covers:
- MasterSchemaResultValidator (sync stub raises, async success/failure)
- ElasticsearchIndexingDelay (sync stub raises, async wait+pass-through)
- ClaimProcessingResultAggregator (sync stub raises, async completed/failed paths)
- ShouldProceedGate (sync stub raises, async proceed/abort)
- FeatureFlaggedSingleClaimProcessor runtime dispatch
- UnifiedClaimProcessor.run_async() (happy path, interrupt re-raise,
  404-connection-gone, 404-non-connection, generic error)
- UnifiedClaimProcessor.run() thin async wrapper
"""

from __future__ import annotations

from datetime import datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import HTTPStatusError, Request, Response

from app.execution import ConnectionGoneException, InterruptException
from app.models.denied_claims import StoredClaim
from app.pipelines.denied_claims_remediation.processors import unified_claim_processor
from app.pipelines.denied_claims_remediation.processors.unified_claim_processor import (  # noqa: E501
    ClaimProcessingResultAggregator,
    ElasticsearchIndexingDelay,
    FeatureFlaggedSingleClaimProcessor,
    MasterSchemaResultValidator,
    ShouldProceedGate,
    UnifiedClaimProcessor,
)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

_UCM_PATH = "app.pipelines.denied_claims_remediation.processors.unified_claim_processor"  # noqa: E501


def _make_http_status_error(
    status_code: int,
    detail: str = "",
    url: str = "http://test/connections/conn_123",
) -> HTTPStatusError:
    """Build an httpx.HTTPStatusError with the given status code and detail body."""
    req = Request("GET", url)
    resp = Response(status_code, json={"detail": detail}, request=req)
    return HTTPStatusError(f"HTTP {status_code}", request=req, response=resp)


@pytest.fixture
def sample_claim() -> StoredClaim:
    """Provide a sample StoredClaim for testing."""
    return StoredClaim(
        claim_id="claim_123",
        trans_id="trans_123",
        claim_create_timestamp=datetime.now(),
        denial_timestamp=datetime.now(),
        org_id="org_456",
    )


# ---------------------------------------------------------------------------
# MasterSchemaResultValidator
# ---------------------------------------------------------------------------


def test_master_schema_result_validator_run_raises_not_implemented():
    """Sync run() stub must raise NotImplementedError."""
    validator = MasterSchemaResultValidator()
    with pytest.raises(NotImplementedError, match="async execution"):
        validator.run(save_result={}, claim_id="c1", org_id="o1")


@pytest.mark.asyncio
async def test_master_schema_result_validator_run_async_success():
    """run_async returns should_proceed=True when result is 'created'."""
    validator = MasterSchemaResultValidator()
    result = await validator.run_async(
        save_result={"result": "created", "doc_id": "es_doc_1"},
        claim_id="claim_123",
        org_id="org_456",
    )
    assert result["should_proceed"] is True
    assert result["master_schema_success"] is True
    assert result["es_doc_id"] == "es_doc_1"
    assert result["claim_id"] == "claim_123"
    assert result["org_id"] == "org_456"


@pytest.mark.asyncio
async def test_master_schema_result_validator_run_async_updated():
    """run_async returns should_proceed=True when result is 'updated'."""
    validator = MasterSchemaResultValidator()
    result = await validator.run_async(
        save_result={"result": "updated", "doc_id": "es_doc_2"},
        claim_id="claim_123",
        org_id="org_456",
    )
    assert result["should_proceed"] is True
    assert result["master_schema_success"] is True


@pytest.mark.asyncio
async def test_master_schema_result_validator_run_async_failure():
    """run_async returns should_proceed=False for non-created/non-updated results."""
    validator = MasterSchemaResultValidator()
    result = await validator.run_async(
        save_result={"result": "error", "doc_id": ""},
        claim_id="claim_456",
        org_id="org_456",
    )
    assert result["should_proceed"] is False
    assert result["master_schema_success"] is False
    assert result["claim_id"] == "claim_456"


# ---------------------------------------------------------------------------
# ElasticsearchIndexingDelay
# ---------------------------------------------------------------------------


def test_es_indexing_delay_run_raises_not_implemented():
    """Sync run() stub must raise NotImplementedError."""
    delay = ElasticsearchIndexingDelay()
    with pytest.raises(NotImplementedError, match="async execution"):
        delay.run(claim_id="c1", org_id="o1")


@pytest.mark.asyncio
async def test_es_indexing_delay_run_async_waits_and_passes_through():
    """run_async sleeps 3 s then returns claim_id and org_id unchanged."""
    delay = ElasticsearchIndexingDelay()
    with patch(f"{_UCM_PATH}.asyncio.sleep", new_callable=AsyncMock) as mock_sleep:
        result = await delay.run_async(claim_id="claim_123", org_id="org_456")

    mock_sleep.assert_awaited_once_with(3)
    assert result["claim_id"] == "claim_123"
    assert result["org_id"] == "org_456"


# ---------------------------------------------------------------------------
# ClaimProcessingResultAggregator
# ---------------------------------------------------------------------------


def test_result_aggregator_run_raises_not_implemented():
    """Sync run() stub must raise NotImplementedError."""
    agg = ClaimProcessingResultAggregator()
    with pytest.raises(NotImplementedError, match="async execution"):
        agg.run(master_schema_success=True, claim_id="c1", es_doc_id="e1")


@pytest.mark.asyncio
async def test_result_aggregator_run_async_completed():
    """run_async returns final_status='completed' when both pipelines succeed."""
    agg = ClaimProcessingResultAggregator()
    result = await agg.run_async(
        master_schema_success=True,
        claim_id="claim_123",
        es_doc_id="es_doc_1",
        single_claim_result={"result": "created", "doc_id": "claim_doc_1"},
    )
    assert result["final_status"] == "completed"
    assert result["master_schema_success"] is True
    assert result["single_claim_success"] is True
    assert result["es_doc_id"] == "es_doc_1"
    assert result["claim_doc_id"] == "claim_doc_1"
    assert result["claim_id"] == "claim_123"


@pytest.mark.asyncio
async def test_result_aggregator_run_async_completed_claim_service_shape():
    """run_async handles claim-service success shape (success=True, no result key)."""
    agg = ClaimProcessingResultAggregator()
    result = await agg.run_async(
        master_schema_success=True,
        claim_id="claim_123",
        es_doc_id="es_doc_1",
        single_claim_result={"success": True},
    )
    assert result["final_status"] == "completed"
    assert result["single_claim_success"] is True


@pytest.mark.asyncio
async def test_result_aggregator_run_async_partial_when_single_claim_fails():
    """run_async returns final_status='partial' when single claim fails."""
    agg = ClaimProcessingResultAggregator()
    result = await agg.run_async(
        master_schema_success=True,
        claim_id="claim_123",
        es_doc_id="es_doc_1",
        single_claim_result={"result": "error"},
    )
    assert result["final_status"] == "partial"
    assert result["single_claim_success"] is False


@pytest.mark.asyncio
async def test_result_aggregator_run_async_failed_when_master_schema_fails():
    """run_async returns final_status='failed' when master schema fails."""
    agg = ClaimProcessingResultAggregator()
    result = await agg.run_async(
        master_schema_success=False,
        claim_id="claim_123",
        es_doc_id="",
        single_claim_result={"result": "created"},
    )
    assert result["final_status"] == "failed"


@pytest.mark.asyncio
async def test_result_aggregator_run_async_partial_when_no_single_claim_result():
    """run_async returns final_status='partial' when single_claim_result is None."""
    agg = ClaimProcessingResultAggregator()
    result = await agg.run_async(
        master_schema_success=True,
        claim_id="claim_123",
        es_doc_id="es_doc_1",
        single_claim_result=None,
    )
    assert result["final_status"] == "partial"
    assert result["single_claim_success"] is False


@pytest.mark.asyncio
async def test_result_aggregator_run_async_updated_single_claim():
    """run_async recognises 'updated' as a success result from ES write."""
    agg = ClaimProcessingResultAggregator()
    result = await agg.run_async(
        master_schema_success=True,
        claim_id="claim_123",
        es_doc_id="es_doc_1",
        single_claim_result={"result": "updated", "doc_id": "doc_2"},
    )
    assert result["final_status"] == "completed"
    assert result["claim_doc_id"] == "doc_2"


# ---------------------------------------------------------------------------
# ShouldProceedGate
# ---------------------------------------------------------------------------


def test_should_proceed_gate_run_raises_not_implemented():
    """Sync run() stub must raise NotImplementedError."""
    gate = ShouldProceedGate()
    with pytest.raises(NotImplementedError, match="async execution"):
        gate.run(should_proceed=True, claim_id="c1", org_id="o1")


@pytest.mark.asyncio
async def test_should_proceed_gate_run_async_proceeds():
    """run_async passes through claim_id and org_id when should_proceed is True."""
    gate = ShouldProceedGate()
    result = await gate.run_async(
        should_proceed=True, claim_id="claim_123", org_id="org_456"
    )
    assert result["claim_id"] == "claim_123"
    assert result["org_id"] == "org_456"


@pytest.mark.asyncio
async def test_should_proceed_gate_run_async_aborts_when_false():
    """run_async raises RuntimeError when should_proceed is False."""
    gate = ShouldProceedGate()
    with pytest.raises(RuntimeError, match="Master schema failed"):
        await gate.run_async(
            should_proceed=False, claim_id="claim_123", org_id="org_456"
        )


# ---------------------------------------------------------------------------
# FeatureFlaggedSingleClaimProcessor
# ---------------------------------------------------------------------------


def test_build_single_claim_component_returns_dispatcher():
    """Build helper returns the runtime dispatcher component."""
    with (
        patch(
            f"{_UCM_PATH}.ProcessSingleClaimPipeline",
            return_value=MagicMock(name="legacy"),
        ),
        patch(
            f"{_UCM_PATH}.ProcessSingleClaimEnhancedPipeline",
            return_value=MagicMock(name="enhanced"),
        ),
    ):
        result = unified_claim_processor._build_single_claim_component()

    assert isinstance(result, FeatureFlaggedSingleClaimProcessor)


@pytest.mark.asyncio
async def test_dispatcher_uses_legacy_when_flag_off():
    """Runtime dispatch uses the legacy pipeline when the flag is disabled."""
    legacy_pipeline = MagicMock()
    legacy_pipeline.run_async = AsyncMock(
        return_value={"save_result": {"result": "ok"}}
    )
    enhanced_pipeline = MagicMock()
    enhanced_pipeline.run_async = AsyncMock()

    with (
        patch(f"{_UCM_PATH}.ProcessSingleClaimPipeline", return_value=legacy_pipeline),
        patch(
            f"{_UCM_PATH}.ProcessSingleClaimEnhancedPipeline",
            return_value=enhanced_pipeline,
        ),
        patch(f"{_UCM_PATH}.feature_flag_service", new_callable=AsyncMock) as mock_ff,
    ):
        mock_ff.get_variation_detail.return_value = {
            "value": False,
            "reason": "DEFAULT",
        }
        dispatcher = FeatureFlaggedSingleClaimProcessor()
        result = await dispatcher.run_async("claim_123", "org_456")

    assert result == {"save_result": {"result": "ok"}}
    legacy_pipeline.run_async.assert_awaited_once_with(
        claim_id="claim_123",
        organization_id="org_456",
    )
    enhanced_pipeline.run_async.assert_not_called()


@pytest.mark.asyncio
async def test_dispatcher_uses_enhanced_when_flag_on():
    """Runtime dispatch uses the enhanced pipeline when the flag is enabled."""
    legacy_pipeline = MagicMock()
    legacy_pipeline.run_async = AsyncMock()
    enhanced_pipeline = MagicMock()
    enhanced_pipeline.run_async = AsyncMock(
        return_value={"frontend_output": {"claim_id": "claim_123"}}
    )

    with (
        patch(f"{_UCM_PATH}.ProcessSingleClaimPipeline", return_value=legacy_pipeline),
        patch(
            f"{_UCM_PATH}.ProcessSingleClaimEnhancedPipeline",
            return_value=enhanced_pipeline,
        ),
        patch(f"{_UCM_PATH}.feature_flag_service", new_callable=AsyncMock) as mock_ff,
    ):
        mock_ff.get_variation_detail.return_value = {
            "value": True,
            "reason": "TARGETING_MATCH",
        }
        dispatcher = FeatureFlaggedSingleClaimProcessor()
        result = await dispatcher.run_async("claim_123", "org_456", example="value")

    assert result == {"frontend_output": {"claim_id": "claim_123"}}
    enhanced_pipeline.run_async.assert_awaited_once_with(
        claim_id="claim_123",
        organization_id="org_456",
        example="value",
    )
    legacy_pipeline.run_async.assert_not_called()


# ---------------------------------------------------------------------------
# UnifiedClaimProcessor.run_async()
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_run_async_happy_path(sample_claim):
    """run_async extracts and returns aggregated result from the pipeline."""
    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.return_value = {
        "result_aggregator": {
            "final_status": "completed",
            "claim_id": "claim_123",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_doc_1",
            "claim_doc_id": "claim_doc_1",
        }
    }

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline  # bypass get_pipeline

    result = await processor.run_async(claim=sample_claim, connection_id="conn_123")

    assert result["status"] == "completed"
    assert result["claim_id"] == "claim_123"
    assert result["master_schema_success"] is True
    assert result["single_claim_success"] is True
    assert result["es_doc_id"] == "es_doc_1"
    assert result["claim_doc_id"] == "claim_doc_1"
    mock_pipeline.run_async.assert_called_once()


@pytest.mark.asyncio
async def test_run_async_calls_get_pipeline_when_not_initialised(sample_claim):
    """run_async fetches the pipeline via get_pipeline when pipeline is None."""
    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.return_value = {
        "result_aggregator": {
            "final_status": "failed",
            "claim_id": "claim_123",
            "master_schema_success": False,
            "single_claim_success": False,
            "es_doc_id": None,
            "claim_doc_id": None,
        }
    }

    with patch(f"{_UCM_PATH}.get_pipeline", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = mock_pipeline
        processor = UnifiedClaimProcessor()
        # pipeline is None — should trigger get_pipeline
        assert processor.pipeline is None

        result = await processor.run_async(claim=sample_claim, connection_id="conn_123")

    mock_get.assert_awaited_once_with("unified_claim_processor")
    assert processor.pipeline is mock_pipeline
    assert result["status"] == "failed"


@pytest.mark.asyncio
async def test_run_async_sets_pipeline_once_and_reuses(sample_claim):
    """get_pipeline is only called on the first invocation; pipeline is cached."""
    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.return_value = {
        "result_aggregator": {
            "final_status": "completed",
            "claim_id": "claim_123",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": None,
            "claim_doc_id": None,
        }
    }

    with patch(f"{_UCM_PATH}.get_pipeline", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = mock_pipeline
        processor = UnifiedClaimProcessor()
        await processor.run_async(claim=sample_claim, connection_id="conn_123")
        await processor.run_async(claim=sample_claim, connection_id="conn_123")

    mock_get.assert_awaited_once()  # only called the first time


@pytest.mark.asyncio
async def test_run_async_propagates_interrupt_exception(sample_claim):
    """InterruptException in the chain is re-raised without modification."""
    mock_pipeline = AsyncMock()
    interrupt = InterruptException("stop everything")
    mock_pipeline.run_async.side_effect = interrupt

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    with pytest.raises(InterruptException, match="stop everything"):
        await processor.run_async(claim=sample_claim, connection_id="conn_123")


@pytest.mark.asyncio
async def test_run_async_propagates_interrupt_exception_wrapped_in_runtime_error(
    sample_claim,
):
    """InterruptException wrapped as __cause__ inside RuntimeError is re-raised."""
    interrupt = InterruptException("nested stop")
    wrapper = RuntimeError("haystack wrapper")
    wrapper.__cause__ = interrupt

    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.side_effect = wrapper

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    with pytest.raises(RuntimeError):
        await processor.run_async(claim=sample_claim, connection_id="conn_123")


@pytest.mark.asyncio
async def test_run_async_raises_connection_gone_exception_on_404_connection_not_found(
    sample_claim,
):
    """404 with 'connection not found' detail raises ConnectionGoneException."""
    http_exc = _make_http_status_error(404, detail="Connection conn_123 not found")

    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.side_effect = http_exc

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    with pytest.raises(ConnectionGoneException):
        await processor.run_async(claim=sample_claim, connection_id="conn_123")


@pytest.mark.asyncio
async def test_run_async_raises_connection_gone_exception_when_response_body_not_json(
    sample_claim,
):
    """ConnectionGoneException is raised when the 404 response body is plain text."""
    req = Request("GET", "http://test/connections/conn_123")
    # Plain-text body — response.json() will raise an exception
    resp = Response(404, text="Connection conn_123 not found", request=req)
    http_exc = HTTPStatusError("404", request=req, response=resp)

    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.side_effect = http_exc

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    with pytest.raises(ConnectionGoneException):
        await processor.run_async(claim=sample_claim, connection_id="conn_123")


@pytest.mark.asyncio
async def test_run_async_raises_connection_gone_exception_on_404_wrapped_in_runtime(
    sample_claim,
):
    """ConnectionGoneException raised when 404 is the __cause__ of a RuntimeError."""
    http_exc = _make_http_status_error(
        404, detail="Connection conn_123 not found in database"
    )
    wrapper = RuntimeError("data service error")
    wrapper.__cause__ = http_exc

    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.side_effect = wrapper

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    with pytest.raises(ConnectionGoneException):
        await processor.run_async(claim=sample_claim, connection_id="conn_123")


@pytest.mark.asyncio
async def test_run_async_404_non_connection_detail_returns_failed_dict(sample_claim):
    """A 404 without 'connection not found' detail falls through to generic handling."""
    http_exc = _make_http_status_error(404, detail="Document abc not found")

    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.side_effect = http_exc

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    with patch(f"{_UCM_PATH}.ClaimProcessingStatusElasticUpdateNode") as MockUpdater:
        mock_updater = AsyncMock()
        MockUpdater.return_value = mock_updater

        result = await processor.run_async(claim=sample_claim, connection_id="conn_123")

    assert result["status"] == "failed"
    assert result["claim_id"] == "claim_123"
    assert result["master_schema_success"] is False
    assert result["single_claim_success"] is False


@pytest.mark.asyncio
async def test_run_async_404_with_connection_but_not_not_found_returns_failed(
    sample_claim,
):
    """404 with 'connection' but no 'not found' detail uses generic error handling."""
    http_exc = _make_http_status_error(
        404, detail="connection timeout while fetching document"
    )

    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.side_effect = http_exc

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    with patch(f"{_UCM_PATH}.ClaimProcessingStatusElasticUpdateNode") as MockUpdater:
        mock_updater = AsyncMock()
        MockUpdater.return_value = mock_updater

        result = await processor.run_async(claim=sample_claim, connection_id="conn_123")

    assert result["status"] == "failed"


@pytest.mark.asyncio
async def test_run_async_generic_exception_returns_failed_dict(sample_claim):
    """Generic exceptions are caught, status updated to failed, and a dict returned."""
    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.side_effect = RuntimeError("unexpected failure")

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    with patch(f"{_UCM_PATH}.ClaimProcessingStatusElasticUpdateNode") as MockUpdater:
        mock_updater_instance = AsyncMock()
        MockUpdater.return_value = mock_updater_instance

        result = await processor.run_async(claim=sample_claim, connection_id="conn_123")

    assert result["status"] == "failed"
    assert result["claim_id"] == "claim_123"
    assert "unexpected failure" in result["error"]
    assert result["master_schema_success"] is False
    mock_updater_instance.run_async.assert_awaited_once()


@pytest.mark.asyncio
async def test_run_async_generic_exception_status_updater_reused(sample_claim):
    """The error-path status updater is created once and reused across calls."""
    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.side_effect = RuntimeError("error")

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    with patch(f"{_UCM_PATH}.ClaimProcessingStatusElasticUpdateNode") as MockUpdater:
        mock_updater_instance = AsyncMock()
        MockUpdater.return_value = mock_updater_instance

        await processor.run_async(claim=sample_claim, connection_id="conn_123")
        await processor.run_async(claim=sample_claim, connection_id="conn_123")

    # Constructor called once; second call reuses the cached instance
    MockUpdater.assert_called_once()


@pytest.mark.asyncio
async def test_run_async_status_update_failure_is_swallowed(sample_claim):
    """Status updater failure is logged; run_async still returns a failed dict."""
    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.side_effect = RuntimeError("pipeline error")

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    with patch(f"{_UCM_PATH}.ClaimProcessingStatusElasticUpdateNode") as MockUpdater:
        mock_updater_instance = AsyncMock()
        mock_updater_instance.run_async.side_effect = RuntimeError("update failed")
        MockUpdater.return_value = mock_updater_instance

        result = await processor.run_async(claim=sample_claim, connection_id="conn_123")

    # The outer return still happens even if status update fails
    assert result["status"] == "failed"


# ---------------------------------------------------------------------------
# UnifiedClaimProcessor.run()  — thin async wrapper
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_run_delegates_to_run_async(sample_claim):
    """run() delegates to run_async() and returns the same result."""
    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.return_value = {
        "result_aggregator": {
            "final_status": "completed",
            "claim_id": "claim_123",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_doc_1",
            "claim_doc_id": "claim_doc_1",
        }
    }

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    result_run = await processor.run(
        claim=sample_claim, connection_id="conn_123", is_notes="false"
    )
    assert result_run["status"] == "completed"
    assert result_run["claim_id"] == "claim_123"


@pytest.mark.asyncio
async def test_run_async_missing_result_aggregator_key_returns_failed_status(
    sample_claim,
):
    """Missing result_aggregator key causes status to default to 'failed'."""
    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.return_value = {}  # no result_aggregator

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    result = await processor.run_async(claim=sample_claim, connection_id="conn_123")

    # aggregator_output will be {}, so final_status key missing → defaults to "failed"
    assert result["status"] == "failed"
    assert result["master_schema_success"] is False


# ---------------------------------------------------------------------------
# UnifiedClaimProcessor — execution context tracking branch
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_run_async_updates_and_restores_execution_context(sample_claim):
    """With an active context, run_async injects claim_id and restores it afterwards."""
    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.return_value = {
        "result_aggregator": {
            "final_status": "completed",
            "claim_id": "claim_123",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_doc_1",
            "claim_doc_id": "claim_doc_1",
        }
    }

    mock_context = MagicMock()
    mock_context.organization_id = "org_456"
    mock_context.pipeline_name = "denied_claims_remediation"
    mock_context.execution_id = "exec_abc"

    mock_token = MagicMock()

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    with patch("app.observability.HaystackExecutionTracer") as MockTracer:
        MockTracer.get_context.return_value = mock_context
        MockTracer.set_context.return_value = mock_token

        result = await processor.run_async(claim=sample_claim, connection_id="conn_123")

    assert result["status"] == "completed"
    # set_context was called to inject claim_id into the context
    MockTracer.set_context.assert_called_once()
    # reset_context was called in the finally block with the token
    MockTracer.reset_context.assert_called_once_with(mock_token)


@pytest.mark.asyncio
async def test_run_async_restores_context_even_on_exception(sample_claim):
    """reset_context is called in the finally block even when run_async raises."""
    mock_pipeline = AsyncMock()
    mock_pipeline.run_async.side_effect = InterruptException("stop")

    mock_context = MagicMock()
    mock_context.organization_id = "org_456"
    mock_context.pipeline_name = "denied_claims_remediation"
    mock_context.execution_id = "exec_abc"

    mock_token = MagicMock()

    processor = UnifiedClaimProcessor()
    processor.pipeline = mock_pipeline

    with patch("app.observability.HaystackExecutionTracer") as MockTracer:
        MockTracer.get_context.return_value = mock_context
        MockTracer.set_context.return_value = mock_token

        with pytest.raises(InterruptException):
            await processor.run_async(claim=sample_claim, connection_id="conn_123")

    # reset_context must still be called despite the exception
    MockTracer.reset_context.assert_called_once_with(mock_token)

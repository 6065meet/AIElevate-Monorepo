"""Tests for DeniedClaimsRemediationPipeline."""

from datetime import datetime
from unittest.mock import patch

import pytest

from app.models.denied_claims import DeniedClaim
from app.pipelines.denied_claims_remediation import (
    DeniedClaimsRemediationPipeline,
)


class TestDeniedClaimsRemediationPipelineSimple:
    """Test DeniedClaimsRemediationPipeline class with simplified tests."""

    @pytest.fixture
    def pipeline(self):
        """Create a pipeline instance."""
        return DeniedClaimsRemediationPipeline(enable_tracing=False)

    @pytest.fixture
    def sample_claims(self):
        """Create sample denied claims."""
        return [
            DeniedClaim(
                claim_id="claim_1",
                trans_id="trans_1",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org_123",
            ),
            DeniedClaim(
                claim_id="claim_2",
                trans_id="trans_2",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org_123",
            ),
        ]

    @pytest.mark.asyncio
    async def test_pipeline_initialization(self):
        """Test that pipeline initializes successfully."""
        pipeline = DeniedClaimsRemediationPipeline(enable_tracing=False)
        assert pipeline is not None
        assert pipeline.pipeline is not None

    @pytest.mark.asyncio
    async def test_pipeline_initialization_with_tracing(self):
        """Test pipeline initialization with tracing enabled."""
        with patch(
            "app.pipelines.denied_claims_remediation.DeniedClaimsRemediationPipeline._setup_tracing"
        ):
            pipeline = DeniedClaimsRemediationPipeline(enable_tracing=True)
            assert pipeline.enable_tracing is True

    @pytest.mark.asyncio
    async def test_run_returns_result_dict(self, pipeline):
        """Test that run method returns expected result structure."""
        # Mock the pipeline.run_async to return minimal data
        mock_result = {
            "denied_claims_retriever": {"claims": []},
            "claims_presence_gate": {"has_claims": False, "claim_count": 0},
        }

        with patch.object(
            pipeline.pipeline, "run_async", return_value=mock_result
        ) as mock_run:
            result = await pipeline.run(
                connection_id="conn_123",
                org_id="org_123",
            )

            assert isinstance(result, dict)
            assert "status" in result
            assert "org_id" in result
            assert "execution_time_seconds" in result
            mock_run.assert_called_once()

    @pytest.mark.asyncio
    async def test_run_with_no_claims_returns_completed(self, pipeline):
        """Test that run completes when no claims are found."""
        mock_result = {
            "denied_claims_retriever": {"claims": []},
            "claims_presence_gate": {"has_claims": False, "claim_count": 0},
        }

        with patch.object(pipeline.pipeline, "run_async", return_value=mock_result):
            result = await pipeline.run(
                connection_id="conn_123",
                org_id="org_123",
            )

            assert result["status"] == "completed"
            assert result["message"] == "No claims found"

    @pytest.mark.asyncio
    async def test_run_with_no_unprocessed_claims_returns_completed(self, pipeline):
        """Test that run completes when no unprocessed claims exist."""
        mock_result = {
            "claims_presence_gate": {"has_claims": True, "claim_count": 2},
            "unprocessed_claims_collector": {"claims": []},
        }

        with patch.object(pipeline.pipeline, "run_async", return_value=mock_result):
            result = await pipeline.run(
                connection_id="conn_123",
                org_id="org_123",
            )

            assert result["status"] == "completed"
            assert result["message"] == "No unprocessed claims to process"

    @pytest.mark.asyncio
    async def test_run_with_processed_claims_returns_summary(self, pipeline):
        """Test that run returns summary when claims are processed."""
        mock_result = {
            "claims_presence_gate": {"has_claims": True, "claim_count": 2},
            "unprocessed_claims_collector": {
                "claims": [{"claim_id": "c1"}, {"claim_id": "c2"}]
            },
            "claims_processor": {
                "processed_claims": 2,
                "successful_claims": 1,
                "failed_claims": 1,
                "results": [{"claim_id": "c1"}, {"claim_id": "c2"}],
            },
        }

        with patch.object(pipeline.pipeline, "run_async", return_value=mock_result):
            result = await pipeline.run(
                connection_id="conn_123",
                org_id="org_123",
            )

            assert result["status"] == "completed"
            assert result["message"] == "Pipeline completed"
            assert result["claims_processed"] == 2
            assert result["successful_claims"] == 1
            assert result["failed_claims"] == 1

    @pytest.mark.asyncio
    async def test_run_handles_exception(self, pipeline):
        """Test that run handles pipeline exceptions gracefully."""
        with patch.object(
            pipeline.pipeline, "run_async", side_effect=Exception("Test error")
        ):
            result = await pipeline.run(
                connection_id="conn_123",
                org_id="org_123",
            )

            assert result["status"] == "failed"
            assert "Pipeline failed" in result["message"]

    @pytest.mark.asyncio
    async def test_run_includes_execution_time(self, pipeline):
        """Test that result includes execution_time_seconds."""
        mock_result = {
            "denied_claims_retriever": {"claims": []},
            "claims_presence_gate": {"has_claims": False, "claim_count": 0},
        }

        with patch.object(pipeline.pipeline, "run_async", return_value=mock_result):
            result = await pipeline.run(
                connection_id="conn_123",
                org_id="org_123",
            )

            assert "execution_time_seconds" in result
            assert isinstance(result["execution_time_seconds"], float)
            assert result["execution_time_seconds"] >= 0

    @pytest.mark.asyncio
    async def test_run_passes_connection_id(self, pipeline):
        """Test that connection_id is passed to pipeline."""
        mock_result = {
            "denied_claims_retriever": {"claims": []},
            "claims_presence_gate": {"has_claims": False, "claim_count": 0},
        }

        with patch.object(
            pipeline.pipeline, "run_async", return_value=mock_result
        ) as mock_run:
            await pipeline.run(
                connection_id="test_conn_123",
                org_id="org_123",
            )

            call_args = mock_run.call_args
            assert call_args is not None
            data = call_args[1].get("data", {})
            assert data["denied_claims_retriever"]["connection_id"] == "test_conn_123"

    @pytest.mark.asyncio
    async def test_run_accepts_all_parameters(self, pipeline):
        """Test that run method accepts all documented parameters."""
        mock_result = {
            "denied_claims_retriever": {"claims": []},
            "claims_presence_gate": {"has_claims": False, "claim_count": 0},
        }

        with patch.object(pipeline.pipeline, "run_async", return_value=mock_result):
            # Should not raise any exceptions
            result = await pipeline.run(
                connection_id="conn_123",
                org_id="org_123",
                run_by_timestamp="2024-01-01T00:00:00",
                is_notes="true",
                max_concurrent=5,
                batch_size=50,
            )

            assert result["status"] == "completed"

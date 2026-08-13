"""Tests for DeniedClaimsRemediationPipeline."""

from datetime import datetime
from unittest.mock import AsyncMock, patch

import pytest
from haystack import component

from app.models.denied_claims import DeniedClaim, StoredClaim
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
            assert "execution_id" in result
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
        mock_phase1_result = {
            "claims_presence_gate": {"has_claims": True, "claim_count": 2},
        }

        with (
            patch.object(
                pipeline.pipeline, "run_async", return_value=mock_phase1_result
            ),
            patch(
                "app.pipelines.denied_claims_remediation.ClaimProcessingElasticRetrieverNode"
            ) as MockRetriever,
        ):
            mock_retriever_instance = AsyncMock()
            mock_retriever_instance.run_async.return_value = {
                "claims": [],
                "has_more": False,
                "total_count": 0,
            }
            MockRetriever.return_value = mock_retriever_instance

            result = await pipeline.run(
                connection_id="conn_123",
                org_id="org_123",
            )

            assert result["status"] == "completed"
            assert result["message"] == "No unprocessed claims to process"

    @pytest.mark.asyncio
    async def test_run_with_processed_claims_returns_summary(self, pipeline):
        """Test that run returns summary when claims are processed."""
        stored_claims = [
            StoredClaim(
                claim_id="c1",
                trans_id="t1",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org_123",
            ),
            StoredClaim(
                claim_id="c2",
                trans_id="t2",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org_123",
            ),
        ]

        mock_phase1_result = {
            "claims_presence_gate": {"has_claims": True, "claim_count": 2},
        }

        async def fake_processor(claim, **_kwargs):
            if claim.claim_id == "c1":
                return {"claim_id": "c1", "status": "completed"}
            return {"claim_id": "c2", "status": "failed", "error": "test error"}

        with (
            patch.object(
                pipeline.pipeline, "run_async", return_value=mock_phase1_result
            ),
            patch(
                "app.pipelines.denied_claims_remediation.ClaimProcessingElasticRetrieverNode"
            ) as MockRetriever,
            patch(
                "app.pipelines.denied_claims_remediation.unified_claim_processor.UnifiedClaimProcessor"
            ) as MockProcessor,
        ):
            mock_retriever_instance = AsyncMock()
            mock_retriever_instance.run_async.return_value = {
                "claims": stored_claims,
                "has_more": False,
                "total_count": 2,
            }
            MockRetriever.return_value = mock_retriever_instance

            mock_processor_instance = AsyncMock()
            mock_processor_instance.run_async.side_effect = fake_processor
            MockProcessor.return_value = mock_processor_instance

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
    async def test_run_completes_with_unified_processor_exception(self):
        """Test pipeline completes when a unified processor raises."""
        denied_claims = [
            DeniedClaim(
                claim_id="claim_1",
                trans_id="trans_1",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org_123",
            )
        ]
        stored_claims = [
            StoredClaim(
                claim_id="stored_1",
                trans_id="trans_1",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org_123",
            ),
            StoredClaim(
                claim_id="stored_2",
                trans_id="trans_2",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org_123",
            ),
        ]

        @component
        class FakeDeniedClaimsRetrieverNode:
            @component.output_types(claims=list[DeniedClaim])
            def run(self, **_kwargs):
                raise NotImplementedError

            @component.output_types(claims=list[DeniedClaim])
            async def run_async(self, **_kwargs):
                return {"claims": denied_claims}

        @component
        class FakeClaimsPresenceGate:
            @component.output_types(
                has_claims=bool,
                claim_count=int,
            )
            def run(self, claims: list[DeniedClaim], **_kwargs):
                raise NotImplementedError

            @component.output_types(
                has_claims=bool,
                claim_count=int,
            )
            async def run_async(self, claims: list[DeniedClaim], **_kwargs):
                return {
                    "has_claims": True,
                    "claim_count": len(claims),
                }

        @component
        class FakeClaimProcessingElasticFilterNode:
            @component.output_types(filtered_claims=list[DeniedClaim])
            def run(self, claims: list[DeniedClaim], **_kwargs):
                raise NotImplementedError

            @component.output_types(filtered_claims=list[DeniedClaim])
            async def run_async(self, claims: list[DeniedClaim], **_kwargs):
                return {"filtered_claims": claims}

        @component
        class FakeClaimProcessingElasticPusherNode:
            @component.output_types(stored_claims=list[StoredClaim])
            def run(self, claims: list[DeniedClaim], **_kwargs):
                raise NotImplementedError

            @component.output_types(stored_claims=list[StoredClaim])
            async def run_async(self, claims: list[DeniedClaim], **_kwargs):
                return {"stored_claims": stored_claims}

        @component
        class FakeClaimProcessingElasticRetrieverNode:
            @component.output_types(
                claims=list[StoredClaim],
                has_more=bool,
                total_count=int,
            )
            def run(self, **_kwargs):
                raise NotImplementedError

            @component.output_types(
                claims=list[StoredClaim],
                has_more=bool,
                total_count=int,
            )
            async def run_async(self, **_kwargs):
                return {
                    "claims": stored_claims,
                    "has_more": False,
                    "total_count": len(stored_claims),
                }

        class FakeUnifiedClaimProcessor:
            async def run_async(self, claim, **_kwargs):
                if claim.claim_id == "stored_2":
                    raise RuntimeError("sub-pipeline failed")
                return {"claim_id": claim.claim_id, "status": "completed"}

        with (
            patch(
                "app.pipelines.denied_claims_remediation.DeniedClaimsRetrieverNode",
                FakeDeniedClaimsRetrieverNode,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.ClaimsPresenceGate",
                FakeClaimsPresenceGate,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.ClaimProcessingElasticFilterNode",
                FakeClaimProcessingElasticFilterNode,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.ClaimProcessingElasticPusherNode",
                FakeClaimProcessingElasticPusherNode,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.ClaimProcessingElasticRetrieverNode",
                FakeClaimProcessingElasticRetrieverNode,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.unified_claim_processor.UnifiedClaimProcessor",
                FakeUnifiedClaimProcessor,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.asyncio.sleep",
                new=AsyncMock(),
            ),
        ):
            pipeline = DeniedClaimsRemediationPipeline(enable_tracing=False)
            result = await pipeline.run(
                connection_id="conn_123",
                org_id="org_123",
            )

        assert result["status"] == "completed"
        assert result["message"] == "Pipeline completed"
        assert result["claims_processed"] == 2
        assert result["successful_claims"] == 1
        assert result["failed_claims"] == 1
        # result no longer includes a per-claim "results" list — only
        # counters are tracked to avoid O(N) memory accumulation.

    @pytest.mark.asyncio
    async def test_run_completes_with_unified_processor_failed_status(self):
        """Test pipeline completes when a unified processor returns failed."""
        denied_claims = [
            DeniedClaim(
                claim_id="claim_1",
                trans_id="trans_1",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org_123",
            )
        ]
        stored_claims = [
            StoredClaim(
                claim_id="stored_1",
                trans_id="trans_1",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org_123",
            ),
            StoredClaim(
                claim_id="stored_2",
                trans_id="trans_2",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org_123",
            ),
        ]

        @component
        class FakeDeniedClaimsRetrieverNode:
            @component.output_types(claims=list[DeniedClaim])
            def run(self, **_kwargs):
                raise NotImplementedError

            @component.output_types(claims=list[DeniedClaim])
            async def run_async(self, **_kwargs):
                return {"claims": denied_claims}

        @component
        class FakeClaimsPresenceGate:
            @component.output_types(
                has_claims=bool,
                claim_count=int,
            )
            def run(self, claims: list[DeniedClaim], **_kwargs):
                raise NotImplementedError

            @component.output_types(
                has_claims=bool,
                claim_count=int,
            )
            async def run_async(self, claims: list[DeniedClaim], **_kwargs):
                return {
                    "has_claims": True,
                    "claim_count": len(claims),
                }

        @component
        class FakeClaimProcessingElasticFilterNode:
            @component.output_types(filtered_claims=list[DeniedClaim])
            def run(self, claims: list[DeniedClaim], **_kwargs):
                raise NotImplementedError

            @component.output_types(filtered_claims=list[DeniedClaim])
            async def run_async(self, claims: list[DeniedClaim], **_kwargs):
                return {"filtered_claims": claims}

        @component
        class FakeClaimProcessingElasticPusherNode:
            @component.output_types(stored_claims=list[StoredClaim])
            def run(self, claims: list[DeniedClaim], **_kwargs):
                raise NotImplementedError

            @component.output_types(stored_claims=list[StoredClaim])
            async def run_async(self, claims: list[DeniedClaim], **_kwargs):
                return {"stored_claims": stored_claims}

        @component
        class FakeClaimProcessingElasticRetrieverNode:
            @component.output_types(
                claims=list[StoredClaim],
                has_more=bool,
                total_count=int,
            )
            def run(self, **_kwargs):
                raise NotImplementedError

            @component.output_types(
                claims=list[StoredClaim],
                has_more=bool,
                total_count=int,
            )
            async def run_async(self, **_kwargs):
                return {
                    "claims": stored_claims,
                    "has_more": False,
                    "total_count": len(stored_claims),
                }

        class FakeUnifiedClaimProcessor:
            async def run_async(self, claim, **_kwargs):
                if claim.claim_id == "stored_2":
                    return {
                        "claim_id": claim.claim_id,
                        "status": "failed",
                        "error": "failed response",
                    }
                return {"claim_id": claim.claim_id, "status": "completed"}

        with (
            patch(
                "app.pipelines.denied_claims_remediation.DeniedClaimsRetrieverNode",
                FakeDeniedClaimsRetrieverNode,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.ClaimsPresenceGate",
                FakeClaimsPresenceGate,  # updated: no claims in output
            ),
            patch(
                "app.pipelines.denied_claims_remediation.ClaimProcessingElasticFilterNode",
                FakeClaimProcessingElasticFilterNode,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.ClaimProcessingElasticPusherNode",
                FakeClaimProcessingElasticPusherNode,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.ClaimProcessingElasticRetrieverNode",
                FakeClaimProcessingElasticRetrieverNode,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.unified_claim_processor.UnifiedClaimProcessor",
                FakeUnifiedClaimProcessor,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.asyncio.sleep",
                new=AsyncMock(),
            ),
        ):
            pipeline = DeniedClaimsRemediationPipeline(enable_tracing=False)
            result = await pipeline.run(
                connection_id="conn_123",
                org_id="org_123",
            )

        assert result["status"] == "completed"
        assert result["message"] == "Pipeline completed"
        assert result["claims_processed"] == 2
        assert result["successful_claims"] == 1
        assert result["failed_claims"] == 1
        # result no longer includes a per-claim "results" list — only
        # counters are tracked to avoid O(N) memory accumulation.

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

    @pytest.mark.asyncio
    async def test_pipeline_instance_is_reused(self):
        """Test that the same pipeline instance is reused across multiple run calls."""
        pipeline = DeniedClaimsRemediationPipeline(enable_tracing=False)

        first_pipeline = pipeline.pipeline

        await pipeline.run(connection_id="conn_1", org_id="org_1")
        await pipeline.run(connection_id="conn_1", org_id="org_1")

        assert pipeline.pipeline is first_pipeline

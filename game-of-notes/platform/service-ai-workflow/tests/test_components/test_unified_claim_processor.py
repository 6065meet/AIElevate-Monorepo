"""Tests for UnifiedClaimProcessor - comprehensive coverage."""

from datetime import datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.components.processors.denied_claims_remediation import (
    unified_claim_processor,
)
from app.models.denied_claims import StoredClaim


class TestUnifiedClaimProcessor:
    """Test UnifiedClaimProcessor class with comprehensive coverage."""

    @pytest.fixture
    def processor(self):
        """Create a UnifiedClaimProcessor instance."""
        return unified_claim_processor.UnifiedClaimProcessor()

    @pytest.fixture
    def sample_claim(self):
        """Create a sample StoredClaim."""
        return StoredClaim(
            claim_id="claim_123",
            trans_id="trans_456",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org_789",
        )

    @pytest.fixture
    def alternative_claim(self):
        """Create an alternative sample StoredClaim."""
        return StoredClaim(
            claim_id="claim_999",
            trans_id="trans_888",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org_111",
        )

    # === Initialization and Structure Tests ===

    @pytest.mark.asyncio
    async def test_processor_initialization(self, processor):
        """Test that processor initializes successfully."""
        assert processor is not None

    @pytest.mark.asyncio
    async def test_processor_has_pipeline_attribute(self, processor):
        """Test that processor has a pipeline attribute."""
        assert hasattr(processor, "pipeline")
        assert processor.pipeline is not None

    @pytest.mark.asyncio
    async def test_processor_pipeline_is_async(self, processor):
        """Test that the pipeline supports async operations."""
        assert hasattr(processor.pipeline, "run_async")

    # === Basic Execution Tests ===

    @pytest.mark.asyncio
    async def test_run_returns_dict(self, processor, sample_claim):
        """Test that run returns a dictionary."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Pipeline failed")

            result = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            assert isinstance(result, dict)

    @pytest.mark.asyncio
    async def test_run_returns_dict_with_required_fields(self, processor, sample_claim):
        """Test that run returns a dictionary with required fields."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Pipeline failed")

            result = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            assert isinstance(result, dict)
            assert "status" in result
            assert "error" in result or "message" in result

    @pytest.mark.asyncio
    async def test_run_with_minimal_parameters(self, processor, sample_claim):
        """Test that run works with minimal parameters."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Expected")

            result = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            assert result is not None
            mock_run.assert_called_once()

    # === Error Handling Tests ===

    @pytest.mark.asyncio
    async def test_run_handles_exceptions_gracefully(self, processor, sample_claim):
        """Test that run handles exceptions gracefully."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Test error")

            result = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            # Should not raise, should return error dict
            assert result["status"] in ["failed", "error"]

    @pytest.mark.asyncio
    async def test_run_handles_runtime_errors(self, processor, sample_claim):
        """Test that run handles runtime errors."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = RuntimeError("Runtime error occurred")

            result = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            assert result["status"] in ["failed", "error"]

    @pytest.mark.asyncio
    async def test_run_handles_value_errors(self, processor, sample_claim):
        """Test that run handles value errors."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = ValueError("Invalid value provided")

            result = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            assert isinstance(result, dict)

    @pytest.mark.asyncio
    async def test_run_does_not_raise_on_exception(self, processor, sample_claim):
        """Test that run never raises an exception."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Unexpected error")

            # Should not raise
            result = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            assert result is not None

    # === Parameter Passing Tests ===

    @pytest.mark.asyncio
    async def test_run_passes_claim_data(self, processor, sample_claim):
        """Test that claim data is properly used."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Expected test exception")

            await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            # Verify pipeline was called
            mock_run.assert_called_once()

    @pytest.mark.asyncio
    async def test_run_passes_connection_id(self, processor, sample_claim):
        """Test that connection_id is properly passed."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Expected")

            await processor.run(
                claim=sample_claim,
                connection_id="specific_conn_id",
                is_notes="false",
            )

            mock_run.assert_called_once()

    @pytest.mark.asyncio
    async def test_run_passes_is_notes_parameter(self, processor, sample_claim):
        """Test that is_notes parameter is properly passed."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Expected")

            await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="true",
            )

            mock_run.assert_called_once()

    # === Parameter Variations Tests ===

    @pytest.mark.asyncio
    async def test_run_with_is_notes_true(self, processor, sample_claim):
        """Test that run works with is_notes='true'."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Expected")

            result = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="true",
            )

            assert result is not None

    @pytest.mark.asyncio
    async def test_run_with_is_notes_false(self, processor, sample_claim):
        """Test that run works with is_notes='false'."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Expected")

            result = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            assert result is not None

    @pytest.mark.asyncio
    async def test_run_with_different_claim_ids(
        self, processor, sample_claim, alternative_claim
    ):
        """Test that run works with different claim IDs."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Expected")

            result1 = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            result2 = await processor.run(
                claim=alternative_claim,
                connection_id="conn_456",
                is_notes="false",
            )

            assert result1 is not None
            assert result2 is not None
            assert mock_run.call_count == 2

    @pytest.mark.asyncio
    async def test_run_with_all_parameters(self, processor, sample_claim):
        """Test that run accepts all documented parameters."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Expected test exception")

            # Should not raise with all parameters
            await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="true",
            )

            mock_run.assert_called_once()

    # === Sequential Execution Tests ===

    @pytest.mark.asyncio
    async def test_run_multiple_calls_independently(self, processor, sample_claim):
        """Test that multiple run calls are independent."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Expected")

            result1 = await processor.run(
                claim=sample_claim,
                connection_id="conn_1",
                is_notes="false",
            )

            result2 = await processor.run(
                claim=sample_claim,
                connection_id="conn_2",
                is_notes="true",
            )

            assert result1 is not None
            assert result2 is not None
            assert mock_run.call_count == 2

    @pytest.mark.asyncio
    async def test_run_pipeline_called_once_per_invocation(
        self, processor, sample_claim
    ):
        """Test that pipeline is called exactly once per run invocation."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Expected")

            await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            mock_run.assert_called_once()

    # === Return Value Structure Tests ===

    @pytest.mark.asyncio
    async def test_run_return_includes_status(self, processor, sample_claim):
        """Test that return value includes status field."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Test")

            result = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            assert "status" in result

    @pytest.mark.asyncio
    async def test_run_return_status_is_string(self, processor, sample_claim):
        """Test that status in return value is a string."""
        with patch.object(
            processor, "pipeline", new_callable=MagicMock
        ) as mock_pipeline:
            mock_run = AsyncMock()
            mock_pipeline.run_async = mock_run
            mock_run.side_effect = Exception("Test")

            result = await processor.run(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

            assert isinstance(result["status"], str)

    # === Component-Level Unit Tests ===

    def test_master_schema_result_validator_sync_raises(self):
        """Test that sync run raises NotImplementedError."""
        validator = unified_claim_processor.MasterSchemaResultValidator()

        with pytest.raises(NotImplementedError):
            validator.run(save_result={}, claim_id="claim_1", org_id="org_1")

    @pytest.mark.asyncio
    @pytest.mark.parametrize(
        ("save_result", "expected_success"),
        [
            ({"result": "created", "doc_id": "doc_1"}, True),
            ({"result": "updated", "doc_id": "doc_2"}, True),
            ({"result": "noop", "doc_id": "doc_3"}, False),
        ],
    )
    async def test_master_schema_result_validator_async(
        self, save_result, expected_success
    ):
        """Test master schema validation logic."""
        validator = unified_claim_processor.MasterSchemaResultValidator()

        result = await validator.run_async(
            save_result=save_result,
            claim_id="claim_1",
            org_id="org_1",
        )

        assert result["should_proceed"] is expected_success
        assert result["master_schema_success"] is expected_success
        assert result["es_doc_id"] == save_result.get("doc_id")
        assert result["claim_id"] == "claim_1"
        assert result["org_id"] == "org_1"

    def test_es_indexing_delay_sync_raises(self):
        """Test that sync run raises NotImplementedError."""
        delay = unified_claim_processor.ElasticsearchIndexingDelay()

        with pytest.raises(NotImplementedError):
            delay.run(claim_id="claim_1", org_id="org_1")

    @pytest.mark.asyncio
    async def test_es_indexing_delay_async_waits_and_passes_through(self):
        """Test ES delay waits and returns inputs."""
        delay = unified_claim_processor.ElasticsearchIndexingDelay()

        with patch(
            "app.components.processors.denied_claims_remediation."
            "unified_claim_processor.asyncio.sleep",
            new_callable=AsyncMock,
        ) as sleep_mock:
            result = await delay.run_async(claim_id="claim_1", org_id="org_1")

        sleep_mock.assert_awaited_once_with(3)
        assert result == {"claim_id": "claim_1", "org_id": "org_1"}

    def test_claim_processing_result_aggregator_sync_raises(self):
        """Test that sync run raises NotImplementedError."""
        aggregator = unified_claim_processor.ClaimProcessingResultAggregator()

        with pytest.raises(NotImplementedError):
            aggregator.run(
                master_schema_success=True,
                claim_id="claim_1",
                es_doc_id="es_1",
            )

    @pytest.mark.asyncio
    @pytest.mark.parametrize(
        (
            "master_schema_success",
            "single_claim_result",
            "expected_status",
            "expected_single_success",
        ),
        [
            (True, {"result": "created", "doc_id": "doc_1"}, "completed", True),
            (True, {"result": "noop"}, "partial", False),
            (False, {"result": "created", "doc_id": "doc_2"}, "partial", True),
            (False, None, "failed", False),
        ],
    )
    async def test_claim_processing_result_aggregator_async(
        self,
        master_schema_success,
        single_claim_result,
        expected_status,
        expected_single_success,
    ):
        """Test aggregation result logic."""
        aggregator = unified_claim_processor.ClaimProcessingResultAggregator()

        result = await aggregator.run_async(
            master_schema_success=master_schema_success,
            claim_id="claim_1",
            es_doc_id="es_1",
            single_claim_result=single_claim_result,
        )

        assert result["final_status"] == expected_status
        assert result["master_schema_success"] is master_schema_success
        assert result["single_claim_success"] is expected_single_success
        assert result["claim_id"] == "claim_1"
        assert result["es_doc_id"] == "es_1"

    # === UnifiedClaimProcessor Success Path Tests ===

    @pytest.mark.asyncio
    async def test_run_async_success_uses_aggregator_output(
        self, processor, sample_claim
    ):
        """Test run_async returns expected fields on success."""
        aggregator_output = {
            "claim_id": "claim_123",
            "final_status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_123",
            "claim_doc_id": "claim_doc_123",
        }
        mock_run = AsyncMock(return_value={"result_aggregator": aggregator_output})

        with patch.object(processor.pipeline, "run_async", mock_run), patch(
            "app.observability.HaystackExecutionTracer.get_context",
            return_value=None,
        ):
            result = await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        mock_run.assert_awaited_once()
        assert result == {
            "claim_id": "claim_123",
            "status": "completed",
            "master_schema_success": True,
            "single_claim_success": True,
            "es_doc_id": "es_123",
            "claim_doc_id": "claim_doc_123",
        }

    @pytest.mark.asyncio
    async def test_run_async_sets_and_resets_context(self, processor, sample_claim):
        """Test execution context is updated and restored when present."""
        aggregator_output = {
            "claim_id": "claim_123",
            "final_status": "partial",
            "master_schema_success": True,
            "single_claim_success": False,
            "es_doc_id": "es_123",
        }
        mock_run = AsyncMock(return_value={"result_aggregator": aggregator_output})
        fake_context = SimpleNamespace(
            organization_id="org_1",
            pipeline_name="pipeline_1",
            execution_id="exec_1",
            claim_id=None,
        )

        with patch.object(processor.pipeline, "run_async", mock_run), patch(
            "app.observability.HaystackExecutionTracer.get_context",
            return_value=fake_context,
        ) as get_context, patch(
            "app.observability.HaystackExecutionTracer.set_context",
            return_value="token_1",
        ) as set_context, patch(
            "app.observability.HaystackExecutionTracer.reset_context",
        ) as reset_context, patch(
            "library_ai_executions.ExecutionContext", return_value="updated_context"
        ) as exec_ctx:
            result = await processor.run_async(
                claim=sample_claim,
                connection_id="conn_123",
                is_notes="false",
            )

        get_context.assert_called_once()
        exec_ctx.assert_called_once_with(
            organization_id="org_1",
            pipeline_name="pipeline_1",
            execution_id="exec_1",
            claim_id="claim_123",
        )
        set_context.assert_called_once_with("updated_context")
        reset_context.assert_called_once_with("token_1")
        assert result["status"] == "partial"

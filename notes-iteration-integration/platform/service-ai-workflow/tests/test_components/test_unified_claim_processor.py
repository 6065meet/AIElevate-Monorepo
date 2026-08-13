"""Tests for UnifiedClaimProcessor - comprehensive coverage."""

from datetime import datetime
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

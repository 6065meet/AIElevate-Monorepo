"""Tests for ClaimProcessingStatusElasticUpdateNode."""

from datetime import datetime
from unittest.mock import AsyncMock, patch

import pytest

from app.components.gateways.claim_processing import (
    ClaimProcessingStatusElasticUpdateNode,
)
from app.models.denied_claims import StoredClaim


class TestClaimProcessingStatusElasticUpdateNode:
    """Test ClaimProcessingStatusElasticUpdateNode class."""

    @pytest.fixture
    def mock_data_client(self):
        """Create a mock DataServiceClient."""
        return AsyncMock()

    @pytest.fixture
    def updater(self, mock_data_client):
        """Create a ClaimProcessingStatusElasticUpdateNode instance with mocked client."""  # noqa
        return ClaimProcessingStatusElasticUpdateNode(data_client=mock_data_client)

    @pytest.fixture
    def sample_claim(self):
        """Create a sample StoredClaim."""
        return StoredClaim(
            claim_id="claim1",
            trans_id="trans1",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org1",
            status="not_started",
        )

    @pytest.mark.asyncio
    async def test_run_success_with_document_id(
        self, updater, mock_data_client, sample_claim
    ):
        """Test successful update when claim has Elasticsearch document ID."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {
            "message": "Document updated successfully"
        }

        result = await updater.run_async(
            claim=sample_claim, status="completed", result={"key": "value"}
        )

        assert result["success"] is True
        mock_data_client.update_document.assert_called_once()

    @pytest.mark.asyncio
    async def test_run_success_with_result_field(
        self, updater, mock_data_client, sample_claim
    ):
        """Test successful update when response has 'result' field."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {"result": "updated"}

        result = await updater.run_async(claim=sample_claim, status="processing")

        assert result["success"] is True

    @pytest.mark.asyncio
    async def test_run_success_with_version_field(
        self, updater, mock_data_client, sample_claim
    ):
        """Test successful update when response has '_version' field."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {"_version": 2}

        result = await updater.run_async(claim=sample_claim, status="completed")

        assert result["success"] is True

    @pytest.mark.asyncio
    async def test_run_success_with_id_field(
        self, updater, mock_data_client, sample_claim
    ):
        """Test successful update when response has '_id' field."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {"_id": "doc_123"}

        result = await updater.run_async(claim=sample_claim, status="completed")

        assert result["success"] is True

    @pytest.mark.asyncio
    async def test_run_success_with_shards_info(
        self, updater, mock_data_client, sample_claim
    ):
        """Test successful update when response has shards information."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {"_shards": {"successful": 1}}

        result = await updater.run_async(claim=sample_claim, status="completed")

        assert result["success"] is True

    @pytest.mark.asyncio
    async def test_run_finds_document_by_claim_id(
        self, updater, mock_data_client, sample_claim
    ):
        """Test that document is found by claim_id and org_id when no es_doc_id."""
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "found_doc_123",
                        "_source": {"claim_id": "claim1", "org_id": "org1"},
                    }
                ]
            }
        }
        mock_data_client.update_document.return_value = {"result": "updated"}

        result = await updater.run_async(claim=sample_claim, status="completed")

        assert result["success"] is True
        mock_data_client.search_docs.assert_called_once()

    @pytest.mark.asyncio
    async def test_run_fails_when_document_not_found(
        self, updater, mock_data_client, sample_claim
    ):
        """Test failure when document cannot be found."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        result = await updater.run_async(claim=sample_claim, status="completed")

        assert result["success"] is False

    @pytest.mark.asyncio
    async def test_run_falls_back_to_alternative_update(
        self, updater, mock_data_client, sample_claim
    ):
        """Test fallback to alternative update method when initial fails."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {}  # Empty response = failure
        mock_data_client.get_doc_properties.return_value = {
            "_source": {"claim_id": "claim1", "status": "not_started"}
        }
        mock_data_client.create_document.return_value = {"result": "created"}

        result = await updater.run_async(claim=sample_claim, status="completed")

        assert result["success"] is True
        mock_data_client.get_doc_properties.assert_called_once()
        mock_data_client.create_document.assert_called_once()

    @pytest.mark.asyncio
    async def test_run_includes_error_message(
        self, updater, mock_data_client, sample_claim
    ):
        """Test that error message is included in update."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {"result": "updated"}

        await updater.run_async(
            claim=sample_claim, status="failed", error="Processing error"
        )

        call_args = mock_data_client.update_document.call_args
        update_data = call_args[1]["document_body"]
        assert update_data["error"] == "Processing error"

    @pytest.mark.asyncio
    async def test_run_includes_processing_result(
        self, updater, mock_data_client, sample_claim
    ):
        """Test that processing result is included in update."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {"result": "updated"}
        result_data = {"processed": True, "count": 5}

        await updater.run_async(
            claim=sample_claim, status="completed", result=result_data
        )

        call_args = mock_data_client.update_document.call_args
        update_data = call_args[1]["document_body"]
        assert update_data["processing_result"] == result_data

    @pytest.mark.asyncio
    async def test_run_includes_processed_timestamp(
        self, updater, mock_data_client, sample_claim
    ):
        """Test that processed_at timestamp is set."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {"result": "updated"}

        await updater.run_async(claim=sample_claim, status="completed")

        call_args = mock_data_client.update_document.call_args
        update_data = call_args[1]["document_body"]
        assert "processed_at" in update_data
        assert isinstance(update_data["processed_at"], str)

    @pytest.mark.asyncio
    async def test_run_without_optional_result_and_error(
        self, updater, mock_data_client, sample_claim
    ):
        """Test update without optional result and error fields."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {"result": "updated"}

        result = await updater.run_async(claim=sample_claim, status="processing")

        assert result["success"] is True
        call_args = mock_data_client.update_document.call_args
        update_data = call_args[1]["document_body"]
        assert "error" not in update_data
        assert "processing_result" not in update_data

    @pytest.mark.asyncio
    async def test_run_alternative_update_fails(
        self, updater, mock_data_client, sample_claim
    ):
        """Test when alternative update also fails."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {}
        mock_data_client.get_doc_properties.return_value = {
            "_source": {"claim_id": "claim1"}
        }
        mock_data_client.create_document.return_value = {}  # Also fails

        result = await updater.run_async(claim=sample_claim, status="completed")

        assert result["success"] is False

    @pytest.mark.asyncio
    async def test_run_alternative_update_get_properties_fails(
        self, updater, mock_data_client, sample_claim
    ):
        """Test when getting existing properties fails during fallback."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {}
        mock_data_client.get_doc_properties.side_effect = Exception("Connection error")

        result = await updater.run_async(claim=sample_claim, status="completed")

        assert result["success"] is False

    @pytest.mark.asyncio
    async def test_run_generic_exception_during_update(
        self, updater, mock_data_client, sample_claim
    ):
        """Test handling of generic exception during update."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.side_effect = Exception("Unexpected error")

        result = await updater.run_async(claim=sample_claim, status="completed")

        assert result["success"] is False

    @pytest.mark.asyncio
    async def test_run_search_exception_during_find(
        self, updater, mock_data_client, sample_claim
    ):
        """Test handling of search exception when finding document."""
        mock_data_client.search_docs.side_effect = Exception("Search failed")

        result = await updater.run_async(claim=sample_claim, status="completed")

        assert result["success"] is False

    @pytest.mark.asyncio
    async def test_run_with_default_data_client(self):
        """Test that updater creates default DataServiceClient if not provided."""
        client_path = "app.components.gateways.claim_processing.DataServiceClient"
        with patch(client_path) as mock_class:
            mock_instance = AsyncMock()
            mock_class.return_value = mock_instance
            mock_instance.update_document.return_value = {"result": "updated"}

            sample_claim = StoredClaim(
                claim_id="claim1",
                trans_id="trans1",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org1",
            )
            sample_claim.es_doc_id = "doc_123"

            updater = ClaimProcessingStatusElasticUpdateNode()
            await updater.run_async(claim=sample_claim, status="completed")

            mock_class.assert_called_once_with(timeout=10)

    @pytest.mark.asyncio
    async def test_run_targets_correct_index(
        self, updater, mock_data_client, sample_claim
    ):
        """Test that update targets the correct index."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {"result": "updated"}

        await updater.run_async(claim=sample_claim, status="completed")

        call_args = mock_data_client.update_document.call_args
        assert call_args[1]["index"] == "claim_processing"

    @pytest.mark.asyncio
    async def test_run_with_none_result_and_error(
        self, updater, mock_data_client, sample_claim
    ):
        """Test update with None values for result and error."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {"result": "updated"}

        result = await updater.run_async(
            claim=sample_claim, status="processing", result=None, error=None
        )

        assert result["success"] is True
        call_args = mock_data_client.update_document.call_args
        update_data = call_args[1]["document_body"]
        # result=None and error=None should not be included
        assert "error" not in update_data or update_data.get("error") is None
        assert (
            "processing_result" not in update_data
            or update_data.get("processing_result") is None
        )

    @pytest.mark.asyncio
    async def test_run_respects_noop_result(
        self, updater, mock_data_client, sample_claim
    ):
        """Test successful update when result is 'noop'."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {"result": "noop"}

        result = await updater.run_async(claim=sample_claim, status="completed")

        assert result["success"] is True

    @pytest.mark.asyncio
    async def test_run_alternative_update_with_created_result(
        self, updater, mock_data_client, sample_claim
    ):
        """Test alternative update succeeding with 'created' result."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {}
        mock_data_client.get_doc_properties.return_value = {
            "_source": {"claim_id": "claim1"}
        }
        mock_data_client.create_document.return_value = {"result": "created"}

        result = await updater.run_async(claim=sample_claim, status="completed")

        assert result["success"] is True

    @pytest.mark.asyncio
    async def test_run_uses_correct_status_values(
        self, updater, mock_data_client, sample_claim
    ):
        """Test update with different status values."""
        sample_claim.es_doc_id = "doc_123"
        mock_data_client.update_document.return_value = {"result": "updated"}

        for status in ["processing", "completed", "failed", "pending"]:
            await updater.run_async(claim=sample_claim, status=status)

            call_args = mock_data_client.update_document.call_args
            update_data = call_args[1]["document_body"]
            assert update_data["status"] == status

    def test_sync_wrapper_requires_async(self, updater, sample_claim):
        """Test that sync wrapper enforces async usage."""
        with pytest.raises(NotImplementedError, match="only supports async execution"):
            updater.run(claim=sample_claim, status="processing")

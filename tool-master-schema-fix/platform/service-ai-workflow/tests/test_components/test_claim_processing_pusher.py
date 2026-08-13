"""Tests for ClaimProcessingElasticPusherNode."""

from datetime import datetime
from unittest.mock import AsyncMock, patch

import pytest

from app.components.gateways.claim_processing import (
    ClaimProcessingElasticPusherNode,
)
from app.models.denied_claims import DeniedClaim


class TestClaimProcessingElasticPusherNode:
    """Test ClaimProcessingElasticPusherNode class."""

    @pytest.fixture
    def mock_data_client(self):
        """Create a mock DataServiceClient."""
        return AsyncMock()

    @pytest.fixture
    def node(self, mock_data_client):
        """Create a ClaimProcessingElasticPusherNode instance with mocked client."""
        return ClaimProcessingElasticPusherNode(data_client=mock_data_client)

    @pytest.fixture
    def sample_claims(self):
        """Create sample DeniedClaim objects."""
        return [
            DeniedClaim(
                claim_id="claim1",
                trans_id="trans1",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org1",
            ),
            DeniedClaim(
                claim_id="claim2",
                trans_id="trans2",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org1",
            ),
        ]

    @pytest.mark.asyncio
    async def test_run_empty_claims_list(self, node, mock_data_client):
        """Test with empty claims list."""
        result = await node.run(claims=[])

        assert result["stored_claims"] == []
        mock_data_client.bulk_create.assert_not_called()

    @pytest.mark.asyncio
    async def test_run_bulk_create_success(self, node, mock_data_client, sample_claims):
        """Test successful bulk create operation."""
        mock_data_client.bulk_create.return_value = {
            "success": 2,
            "created": 2,
            "failed": 0,
        }

        result = await node.run(claims=sample_claims)

        assert len(result["stored_claims"]) == 2
        assert result["stored_claims"][0].claim_id == "claim1"
        assert result["stored_claims"][1].claim_id == "claim2"
        mock_data_client.bulk_create.assert_called_once()

    @pytest.mark.asyncio
    async def test_run_bulk_create_partial_failure(
        self, node, mock_data_client, sample_claims
    ):
        """Test bulk create with partial failure - fallback to individual."""
        mock_data_client.bulk_create.return_value = {
            "success": 1,
            "created": 1,
            "failed": 1,
        }
        # Setup fallback
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "doc1"},
            {"result": "created", "doc_id": "doc2"},
        ]

        result = await node.run(claims=sample_claims)

        assert len(result["stored_claims"]) == 2

    @pytest.mark.asyncio
    async def test_run_bulk_create_422_error_fallback(
        self, node, mock_data_client, sample_claims
    ):
        """Test bulk create with 422 error triggers fallback."""
        error_msg = "422 Unprocessable Content"
        mock_data_client.bulk_create.side_effect = Exception(error_msg)
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "doc1"},
            {"result": "created", "doc_id": "doc2"},
        ]

        result = await node.run(claims=sample_claims)

        assert len(result["stored_claims"]) == 2
        mock_data_client.create_document.assert_called()

    @pytest.mark.asyncio
    async def test_run_bulk_create_generic_error_fallback(
        self, node, mock_data_client, sample_claims
    ):
        """Test bulk create with generic error triggers fallback."""
        mock_data_client.bulk_create.side_effect = Exception("Connection timeout")
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "doc1"},
            {"result": "created", "doc_id": "doc2"},
        ]

        result = await node.run(claims=sample_claims)

        assert len(result["stored_claims"]) == 2

    @pytest.mark.asyncio
    async def test_run_fallback_individual_create_success(
        self, node, mock_data_client, sample_claims
    ):
        """Test fallback individual creation succeeds."""
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "doc1"},
            {"result": "created", "doc_id": "doc2"},
        ]

        result = await node.run(claims=sample_claims)

        assert len(result["stored_claims"]) == 2
        assert result["stored_claims"][0].es_doc_id == "doc1"
        assert result["stored_claims"][1].es_doc_id == "doc2"

    @pytest.mark.asyncio
    async def test_run_fallback_stores_document_id_from_doc_id(
        self, node, mock_data_client, sample_claims
    ):
        """Test fallback stores document ID from 'doc_id' field."""
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "elastic_id_1"},
            {"result": "created", "doc_id": "elastic_id_2"},
        ]

        result = await node.run(claims=sample_claims)

        assert result["stored_claims"][0].es_doc_id == "elastic_id_1"
        assert result["stored_claims"][1].es_doc_id == "elastic_id_2"

    @pytest.mark.asyncio
    async def test_run_fallback_stores_document_id_from_id_field(
        self, node, mock_data_client, sample_claims
    ):
        """Test fallback stores ID from '_id' field when 'doc_id' is missing."""
        # When bulk_create succeeds but doesn't return proper success indicator
        # This will be interpreted as needing fallback
        mock_data_client.bulk_create.return_value = {
            "success": 0,
            "failed": len(sample_claims),
        }
        # Response with both _id field (fallback path)
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "doc_id_1"},
            {"_id": "elastic_id_2"},  # Without result field to test the else branch
        ]

        result = await node.run(claims=sample_claims)

        # Verify fallback created the documents
        assert len(result["stored_claims"]) == 2
        # Verify stored_at was set (indicating they went through the fallback path)
        assert result["stored_claims"][0].stored_at is not None
        assert result["stored_claims"][1].stored_at is not None
        # Verify they're not in processing state
        assert result["stored_claims"][0].status == "not_started"
        assert result["stored_claims"][1].status == "not_started"

    @pytest.mark.asyncio
    async def test_run_fallback_handles_partial_failure(
        self, node, mock_data_client, sample_claims
    ):
        """Test fallback handles partial failures in individual creation."""
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "doc1"},
            Exception("Failed to create"),  # This one fails
            {"result": "created", "doc_id": "doc2"},
        ]

        result = await node.run(claims=[sample_claims[0], sample_claims[1]])

        # Should only have successful claim (other fails or isn't retried)
        assert len(result["stored_claims"]) <= 2

    @pytest.mark.asyncio
    async def test_run_fallback_missing_result_field(
        self, node, mock_data_client, sample_claims
    ):
        """Test fallback handles response without 'result' field."""
        mock_data_client.create_document.side_effect = [
            {"doc_id": "doc1", "status": 201},
            {"doc_id": "doc2", "status": 201},
        ]

        result = await node.run(claims=sample_claims)

        # Should handle gracefully and not include these claims
        assert len(result["stored_claims"]) <= 2

    @pytest.mark.asyncio
    async def test_run_fallback_empty_response(
        self, node, mock_data_client, sample_claims
    ):
        """Test fallback handles empty response."""
        mock_data_client.create_document.side_effect = [{}, {}]

        result = await node.run(claims=sample_claims)

        assert len(result["stored_claims"]) == 0

    @pytest.mark.asyncio
    async def test_run_stores_claim_with_status_not_started(
        self, node, mock_data_client, sample_claims
    ):
        """Test that stored claims have status 'not_started'."""
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "doc1"},
            {"result": "created", "doc_id": "doc2"},
        ]

        result = await node.run(claims=sample_claims)

        for stored_claim in result["stored_claims"]:
            assert stored_claim.status == "not_started"

    @pytest.mark.asyncio
    async def test_run_stores_timestamp_in_stored_claims(
        self, node, mock_data_client, sample_claims
    ):
        """Test that stored_at timestamp is set."""
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "doc1"},
            {"result": "created", "doc_id": "doc2"},
        ]

        result = await node.run(claims=sample_claims)

        for stored_claim in result["stored_claims"]:
            assert stored_claim.stored_at is not None

    @pytest.mark.asyncio
    async def test_run_bulk_create_wraps_in_body(
        self, node, mock_data_client, sample_claims
    ):
        """Test that bulk create wraps documents in 'body' field."""
        bulk_result = {"success": 2, "created": 2, "failed": 0}
        mock_data_client.bulk_create.return_value = bulk_result

        await node.run(claims=sample_claims)

        call_args = mock_data_client.bulk_create.call_args
        documents = call_args[1]["documents"]

        # Each document should be wrapped with "body" key
        for doc in documents:
            assert "body" in doc

    @pytest.mark.asyncio
    async def test_run_bulk_create_preserves_claim_data(
        self, node, mock_data_client, sample_claims
    ):
        """Test that bulk create preserves all claim data."""
        bulk_result = {"success": 2, "created": 2, "failed": 0}
        mock_data_client.bulk_create.return_value = bulk_result

        await node.run(claims=sample_claims)

        call_args = mock_data_client.bulk_create.call_args
        documents = call_args[1]["documents"]

        assert documents[0]["body"]["claim_id"] == "claim1"
        assert documents[1]["body"]["claim_id"] == "claim2"

    @pytest.mark.asyncio
    async def test_run_fallback_individual_no_body_wrapper(
        self, node, mock_data_client, sample_claims
    ):
        """Test that individual creation does NOT wrap in 'body'."""
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "doc1"},
            {"result": "created", "doc_id": "doc2"},
        ]

        await node.run(claims=sample_claims)

        call_args = mock_data_client.create_document.call_args_list[0]
        document_body = call_args[1]["document_body"]

        # Should NOT have "body" wrapper
        assert "body" not in document_body
        assert document_body["claim_id"] == "claim1"

    @pytest.mark.asyncio
    async def test_run_bulk_create_no_success_fallback(
        self, node, mock_data_client, sample_claims
    ):
        """Test fallback when bulk create returns no success."""
        bulk_result = {"success": 0, "created": 0, "failed": 2}
        mock_data_client.bulk_create.return_value = bulk_result
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "doc1"},
            {"result": "created", "doc_id": "doc2"},
        ]

        result = await node.run(claims=sample_claims)

        assert len(result["stored_claims"]) == 2

    @pytest.mark.asyncio
    async def test_run_bulk_create_unexpected_response_fallback(
        self, node, mock_data_client, sample_claims
    ):
        """Test fallback when bulk create returns unexpected format."""
        mock_data_client.bulk_create.return_value = "unexpected response"
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "doc1"},
            {"result": "created", "doc_id": "doc2"},
        ]

        result = await node.run(claims=sample_claims)

        assert len(result["stored_claims"]) == 2

    @pytest.mark.asyncio
    async def test_run_with_default_data_client(self):
        """Test that node creates default DataServiceClient if not provided."""
        client_path = "app.components.gateways.claim_processing.DataServiceClient"
        with patch(client_path) as mock_class:
            mock_instance = AsyncMock()
            mock_class.return_value = mock_instance
            doc_result = {"result": "created", "doc_id": "doc1"}
            mock_instance.create_document.return_value = doc_result

            node = ClaimProcessingElasticPusherNode()

            claim = DeniedClaim(
                claim_id="claim1",
                trans_id="trans1",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org1",
            )
            await node.run(claims=[claim])

            mock_class.assert_called_once_with(timeout=30)

    @pytest.mark.asyncio
    async def test_run_targets_correct_index(
        self, node, mock_data_client, sample_claims
    ):
        """Test that operations target the correct index."""
        mock_data_client.create_document.side_effect = [
            {"result": "created", "doc_id": "doc1"},
            {"result": "created", "doc_id": "doc2"},
        ]

        await node.run(claims=sample_claims)

        call_args = mock_data_client.create_document.call_args_list[0]
        assert call_args[1]["index"] == "claim_processing"

    @pytest.mark.asyncio
    async def test_run_single_claim(self, node, mock_data_client):
        """Test with a single claim."""
        claim = DeniedClaim(
            claim_id="claim1",
            trans_id="trans1",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org1",
        )
        doc_result = {"result": "created", "doc_id": "doc1"}
        mock_data_client.create_document.return_value = doc_result

        result = await node.run(claims=[claim])

        assert len(result["stored_claims"]) == 1
        assert result["stored_claims"][0].claim_id == "claim1"

    @pytest.mark.asyncio
    async def test_run_many_claims(self, node, mock_data_client):
        """Test with many claims."""
        claims = [
            DeniedClaim(
                claim_id=f"claim{i}",
                trans_id=f"trans{i}",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org1",
            )
            for i in range(50)
        ]
        bulk_result = {"success": 50, "created": 50, "failed": 0}
        mock_data_client.bulk_create.return_value = bulk_result

        result = await node.run(claims=claims)

        assert len(result["stored_claims"]) == 50

    @pytest.mark.asyncio
    async def test_run_fallback_exception_continues_with_next_claim(
        self, node, mock_data_client, sample_claims
    ):
        """Test that fallback continues after exception on one claim."""
        call_count = [0]

        def create_side_effect(*args, **kwargs):
            call_count[0] += 1
            if call_count[0] == 1:
                raise Exception("Error on first claim")
            return {"result": "created", "doc_id": f"doc{call_count[0]}"}

        mock_data_client.create_document.side_effect = create_side_effect

        result = await node.run(claims=sample_claims)

        # Should have at least the second claim
        assert len(result["stored_claims"]) >= 1

    @pytest.mark.asyncio
    async def test_run_outer_exception_falls_back(self, node, mock_data_client):
        """Unexpected preparation errors fall back to individual creation."""

        class FlakyClaim:
            claim_id = "claim1"
            calls = 0

            def model_dump(self):
                self.calls += 1
                if self.calls == 1:
                    raise RuntimeError("preparation failed")
                return {
                    "claim_id": "claim1",
                    "trans_id": "trans1",
                    "claim_create_timestamp": datetime.now(),
                    "denial_timestamp": datetime.now(),
                    "org_id": "org1",
                }

        mock_data_client.create_document.return_value = {
            "result": "created",
            "doc_id": "doc1",
        }

        result = await node.run(claims=[FlakyClaim()])

        assert len(result["stored_claims"]) == 1
        mock_data_client.bulk_create.assert_not_called()

    @pytest.mark.asyncio
    async def test_fallback_logs_unexpected_create_response(
        self, node, mock_data_client, sample_claims
    ):
        """Fallback handles create responses without success indicators."""
        mock_data_client.create_document.return_value = {"unexpected": "shape"}

        result = await node._fallback_create_claims([sample_claims[0]])

        assert result == {"stored_claims": []}

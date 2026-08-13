"""Tests for ClaimProcessingElasticFilterNode."""

from datetime import datetime
from unittest.mock import AsyncMock, patch

import pytest
from library_ai_data_client.data_service_client import DataServiceUnavailable

from app.components.gateways.claim_processing import ClaimProcessingElasticFilterNode
from app.models.denied_claims import DeniedClaim


class TestClaimProcessingElasticFilterNode:
    """Test ClaimProcessingElasticFilterNode class."""

    @pytest.fixture
    def mock_data_client(self):
        """Create a mock DataServiceClient."""
        return AsyncMock()

    @pytest.fixture
    def filter_node(self, mock_data_client):
        """Create a ClaimProcessingElasticFilterNode instance with mocked client."""
        return ClaimProcessingElasticFilterNode(data_client=mock_data_client)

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
            DeniedClaim(
                claim_id="claim3",
                trans_id="trans3",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org1",
            ),
        ]

    @pytest.mark.asyncio
    async def test_run_empty_claims_list(self, filter_node, mock_data_client):
        """Test with empty claims list."""
        result = await filter_node.run(claims=[], org_id="org1")

        assert result["filtered_claims"] == []
        mock_data_client.search_docs.assert_not_called()

    @pytest.mark.asyncio
    async def test_run_no_existing_claims(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test when no claims already exist."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        result = await filter_node.run(claims=sample_claims, org_id="org1")

        assert len(result["filtered_claims"]) == 3
        assert result["filtered_claims"] == sample_claims

    @pytest.mark.asyncio
    async def test_run_all_claims_already_exist(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test when all claims already exist."""
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {"_source": {"claim_id": "claim1"}},
                    {"_source": {"claim_id": "claim2"}},
                    {"_source": {"claim_id": "claim3"}},
                ]
            }
        }

        result = await filter_node.run(claims=sample_claims, org_id="org1")

        assert result["filtered_claims"] == []

    @pytest.mark.asyncio
    async def test_run_partial_existing_claims(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test when some claims already exist."""
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {"_source": {"claim_id": "claim1"}},
                    {"_source": {"claim_id": "claim3"}},
                ]
            }
        }

        result = await filter_node.run(claims=sample_claims, org_id="org1")

        assert len(result["filtered_claims"]) == 1
        assert result["filtered_claims"][0].claim_id == "claim2"

    @pytest.mark.asyncio
    async def test_run_filters_by_organization(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test that filtering is specific to organization."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        await filter_node.run(claims=sample_claims, org_id="org_specific")

        # Check that the query filters by org_id
        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        assert "org_id.keyword" in str(query)

    @pytest.mark.asyncio
    async def test_run_correct_index_used(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test that correct index is queried."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        await filter_node.run(claims=sample_claims, org_id="org1")

        call_args = mock_data_client.search_docs.call_args
        assert call_args[1]["index"] == "claim_processing"

    @pytest.mark.asyncio
    async def test_run_query_size_limit(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test that query has size limit."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        await filter_node.run(claims=sample_claims, org_id="org1")

        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        assert query["size"] == 10000

    @pytest.mark.asyncio
    async def test_run_requests_only_claim_id_field(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test that only claim_id is requested in response."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        await filter_node.run(claims=sample_claims, org_id="org1")

        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        assert query["_source"] == ["claim_id"]

    @pytest.mark.asyncio
    async def test_run_handles_data_service_unavailable_404(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test handling of DataServiceUnavailable with 404."""
        error_msg = "404 Not Found"
        mock_data_client.search_docs.side_effect = DataServiceUnavailable(error_msg)

        result = await filter_node.run(claims=sample_claims, org_id="org1")

        # Should return all claims as new when index doesn't exist
        assert len(result["filtered_claims"]) == 3
        assert result["filtered_claims"] == sample_claims

    @pytest.mark.asyncio
    async def test_run_handles_data_service_unavailable_not_found(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test handling of DataServiceUnavailable with 'not found'."""
        error_msg = "Index not found"
        mock_data_client.search_docs.side_effect = DataServiceUnavailable(error_msg)

        result = await filter_node.run(claims=sample_claims, org_id="org1")

        assert len(result["filtered_claims"]) == 3

    @pytest.mark.asyncio
    async def test_run_reraises_other_data_service_errors(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test that other DataServiceUnavailable errors are re-raised."""
        error_msg = "Connection timeout"
        mock_data_client.search_docs.side_effect = DataServiceUnavailable(error_msg)

        with pytest.raises(DataServiceUnavailable):
            await filter_node.run(claims=sample_claims, org_id="org1")

    @pytest.mark.asyncio
    async def test_run_handles_generic_exception(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test handling of generic exceptions."""
        error_msg = "Unexpected error"
        mock_data_client.search_docs.side_effect = ValueError(error_msg)

        with pytest.raises(ValueError):
            await filter_node.run(claims=sample_claims, org_id="org1")

    @pytest.mark.asyncio
    async def test_run_handles_missing_source_field(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test handling when response has no _source field."""
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {"_id": "doc1"},  # Missing _source
                    {"_source": {"claim_id": "claim2"}},
                    {"_id": "doc3"},  # Missing _source
                ]
            }
        }

        result = await filter_node.run(claims=sample_claims, org_id="org1")

        # Should only filter out claim2
        assert len(result["filtered_claims"]) == 2
        assert "claim2" not in [c.claim_id for c in result["filtered_claims"]]

    @pytest.mark.asyncio
    async def test_run_handles_missing_claim_id_in_source(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test handling when _source has no claim_id."""
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {"_source": {}},  # No claim_id
                    {"_source": {"claim_id": "claim2"}},
                    {"_source": {"other_field": "value"}},  # No claim_id
                ]
            }
        }

        result = await filter_node.run(claims=sample_claims, org_id="org1")

        # Should only filter out claim2
        assert len(result["filtered_claims"]) == 2

    @pytest.mark.asyncio
    async def test_run_handles_empty_hits(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test handling when response has no hits key."""
        mock_data_client.search_docs.return_value = {"hits": {}}

        result = await filter_node.run(claims=sample_claims, org_id="org1")

        assert len(result["filtered_claims"]) == 3

    @pytest.mark.asyncio
    async def test_run_with_default_data_client(self):
        """Test that filter creates default DataServiceClient if not provided."""
        patch_path = "app.components.gateways.claim_processing.DataServiceClient"
        with patch(patch_path) as mock_class:
            mock_instance = AsyncMock()
            mock_class.return_value = mock_instance
            mock_instance.search_docs.return_value = {"hits": {"hits": []}}

            filter_node = ClaimProcessingElasticFilterNode()

            claim = DeniedClaim(
                claim_id="claim1",
                trans_id="trans1",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org1",
            )
            await filter_node.run(claims=[claim], org_id="org1")

            mock_class.assert_called_once_with(timeout=30)

    @pytest.mark.asyncio
    async def test_run_large_batch_of_claims(self, filter_node, mock_data_client):
        """Test filtering large batch of claims."""
        claims = [
            DeniedClaim(
                claim_id=f"claim{i}",
                trans_id=f"trans{i}",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org1",
            )
            for i in range(100)
        ]

        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {"_source": {"claim_id": f"claim{i}"}}
                    for i in range(0, 100, 2)  # Every other claim exists
                ]
            }
        }

        result = await filter_node.run(claims=claims, org_id="org1")

        assert len(result["filtered_claims"]) == 50

    @pytest.mark.asyncio
    async def test_run_claim_id_type_consistency(self, filter_node, mock_data_client):
        """Test with different claim_id types."""
        claims = [
            DeniedClaim(
                claim_id="claim1",
                trans_id="trans1",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org1",
            ),
            DeniedClaim(
                claim_id="CLAIM2",
                trans_id="trans2",
                claim_create_timestamp=datetime.now(),
                denial_timestamp=datetime.now(),
                org_id="org1",
            ),
        ]

        mock_data_client.search_docs.return_value = {
            "hits": {"hits": [{"_source": {"claim_id": "claim1"}}]}
        }

        result = await filter_node.run(claims=claims, org_id="org1")

        # Should filter only exact match
        assert len(result["filtered_claims"]) == 1
        assert result["filtered_claims"][0].claim_id == "CLAIM2"

    @pytest.mark.asyncio
    async def test_run_returns_same_claim_objects(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test that returned claims are the same objects (not copies)."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        result = await filter_node.run(claims=sample_claims, org_id="org1")

        assert result["filtered_claims"][0] is sample_claims[0]
        assert result["filtered_claims"][1] is sample_claims[1]
        assert result["filtered_claims"][2] is sample_claims[2]

    @pytest.mark.asyncio
    async def test_run_order_preserved(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test that filtered claims maintain original order."""
        mock_data_client.search_docs.return_value = {
            "hits": {"hits": [{"_source": {"claim_id": "claim2"}}]}
        }

        result = await filter_node.run(claims=sample_claims, org_id="org1")

        # claim1 and claim3 should be in order
        assert result["filtered_claims"][0].claim_id == "claim1"
        assert result["filtered_claims"][1].claim_id == "claim3"

    @pytest.mark.asyncio
    async def test_run_query_filter_structure(
        self, filter_node, mock_data_client, sample_claims
    ):
        """Test the query filter structure is correct."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        await filter_node.run(claims=sample_claims, org_id="test_org_123")

        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]

        # Check filter structure - uses 'must' clause
        must_clauses = query["query"]["bool"]["must"]
        org_filter = next(
            (f for f in must_clauses if "term" in f and "org_id.keyword" in f["term"]),
            None,
        )
        assert org_filter is not None
        assert org_filter["term"]["org_id.keyword"] == "test_org_123"

    @pytest.mark.asyncio
    async def test_run_handles_none_claim_id(self, filter_node, mock_data_client):
        """Test handling when claim_id is None in response."""
        claim = DeniedClaim(
            claim_id="claim1",
            trans_id="trans1",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org1",
        )

        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {"_source": {"claim_id": None}},
                    {"_source": {"claim_id": "claim1"}},
                ]
            }
        }

        result = await filter_node.run(claims=[claim], org_id="org1")

        # Should filter out the one with claim_id match
        assert len(result["filtered_claims"]) == 0

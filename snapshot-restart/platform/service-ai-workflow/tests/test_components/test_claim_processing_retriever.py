"""Tests for ClaimProcessingElasticRetrieverNode."""

from datetime import datetime
from unittest.mock import AsyncMock, patch

import pytest
from library_ai_data_client.data_service_client import DataServiceUnavailable

from app.components.gateways.claim_processing import (
    ClaimProcessingElasticRetrieverNode,
)
from app.models.denied_claims import StoredClaim


class TestClaimProcessingElasticRetrieverNode:
    """Test ClaimProcessingElasticRetrieverNode class."""

    @pytest.fixture
    def mock_data_client(self):
        """Create a mock DataServiceClient."""
        return AsyncMock()

    @pytest.fixture
    def retriever(self, mock_data_client):
        """Create a ClaimProcessingElasticRetrieverNode instance with mocked client."""
        return ClaimProcessingElasticRetrieverNode(data_client=mock_data_client)

    @pytest.fixture
    def sample_es_response(self):
        """Create a sample Elasticsearch response."""
        return {
            "hits": {
                "total": {"value": 10},
                "hits": [
                    {
                        "_id": "doc_1",
                        "_source": {
                            "claim_id": "claim_1",
                            "trans_id": "trans_1",
                            "claim_create_timestamp": datetime.now().isoformat(),
                            "denial_timestamp": datetime.now().isoformat(),
                            "org_id": "org_1",
                            "status": "not_started",
                        },
                    },
                    {
                        "_id": "doc_2",
                        "_source": {
                            "claim_id": "claim_2",
                            "trans_id": "trans_2",
                            "claim_create_timestamp": datetime.now().isoformat(),
                            "denial_timestamp": datetime.now().isoformat(),
                            "org_id": "org_1",
                            "status": "error_processing",
                        },
                    },
                ],
            }
        }

    # === Basic Query Tests ===

    @pytest.mark.asyncio
    async def test_run_returns_dict_with_required_fields(
        self, retriever, mock_data_client
    ):
        """Test that run returns dict with claims, has_more, and total_count."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 0}, "hits": []}
        }

        result = await retriever.run(org_id="org_1", batch_size=100, offset=0)

        assert isinstance(result, dict)
        assert "claims" in result
        assert "has_more" in result
        assert "total_count" in result
        assert result["claims"] == []
        assert result["has_more"] is False
        assert result["total_count"] == 0

    @pytest.mark.asyncio
    async def test_run_with_no_claims(self, retriever, mock_data_client):
        """Test run when no unprocessed claims exist."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 0}, "hits": []}
        }

        result = await retriever.run(org_id="org_1")

        assert result["total_count"] == 0
        assert len(result["claims"]) == 0
        assert result["has_more"] is False

    @pytest.mark.asyncio
    async def test_run_retrieves_stored_claims(
        self, retriever, mock_data_client, sample_es_response
    ):
        """Test that run retrieves and converts claims to StoredClaim objects."""
        mock_data_client.search_docs.return_value = sample_es_response

        result = await retriever.run(org_id="org_1")

        assert len(result["claims"]) == 2
        assert isinstance(result["claims"][0], StoredClaim)
        assert isinstance(result["claims"][1], StoredClaim)
        assert result["claims"][0].claim_id == "claim_1"
        assert result["claims"][1].claim_id == "claim_2"

    @pytest.mark.asyncio
    async def test_run_sets_es_doc_id_on_claims(
        self, retriever, mock_data_client, sample_es_response
    ):
        """Test that ES document IDs are set on retrieved claims."""
        mock_data_client.search_docs.return_value = sample_es_response

        result = await retriever.run(org_id="org_1")

        assert result["claims"][0].es_doc_id == "doc_1"
        assert result["claims"][1].es_doc_id == "doc_2"

    @pytest.mark.asyncio
    async def test_run_queries_correct_index(self, retriever, mock_data_client):
        """Test that run queries the correct index."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 0}, "hits": []}
        }

        await retriever.run(org_id="org_1")

        call_args = mock_data_client.search_docs.call_args
        assert call_args[1]["index"] == "claim_processing"

    # === Pagination Tests ===

    @pytest.mark.asyncio
    async def test_run_default_batch_size_is_100(
        self, retriever, mock_data_client, sample_es_response
    ):
        """Test that default batch size is 100."""
        mock_data_client.search_docs.return_value = sample_es_response

        await retriever.run(org_id="org_1")

        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        assert query["size"] == 100

    @pytest.mark.asyncio
    async def test_run_custom_batch_size(self, retriever, mock_data_client):
        """Test run with custom batch size."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 50}, "hits": []}
        }

        await retriever.run(org_id="org_1", batch_size=50)

        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        assert query["size"] == 50

    @pytest.mark.asyncio
    async def test_run_default_offset_is_zero(
        self, retriever, mock_data_client, sample_es_response
    ):
        """Test that default offset is 0."""
        mock_data_client.search_docs.return_value = sample_es_response

        await retriever.run(org_id="org_1")

        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        assert query["from"] == 0

    @pytest.mark.asyncio
    async def test_run_custom_offset(self, retriever, mock_data_client):
        """Test run with custom offset."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 100}, "hits": []}
        }

        await retriever.run(org_id="org_1", offset=50)

        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        assert query["from"] == 50

    @pytest.mark.asyncio
    async def test_run_has_more_false_when_at_end(self, retriever, mock_data_client):
        """Test has_more is False when all results retrieved."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 10}, "hits": []}
        }

        result = await retriever.run(org_id="org_1", batch_size=100, offset=0)

        assert result["has_more"] is False

    @pytest.mark.asyncio
    async def test_run_has_more_true_when_more_exist(
        self, retriever, mock_data_client, sample_es_response
    ):
        """Test has_more is True when more results exist."""
        mock_data_client.search_docs.return_value = {
            **sample_es_response,
            "hits": {**sample_es_response["hits"], "total": {"value": 150}},
        }

        result = await retriever.run(org_id="org_1", batch_size=100, offset=0)

        assert result["has_more"] is True

    @pytest.mark.asyncio
    async def test_run_has_more_false_at_exact_end(self, retriever, mock_data_client):
        """Test has_more calculation at exact boundary."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 100}, "hits": []}
        }

        result = await retriever.run(org_id="org_1", batch_size=100, offset=0)

        assert result["has_more"] is False

    # === Filter Tests ===

    @pytest.mark.asyncio
    async def test_run_filters_by_status_not_started(self, retriever, mock_data_client):
        """Test that query filters by 'not_started' status."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 0}, "hits": []}
        }

        await retriever.run(org_id="org_1")

        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        filters = query["query"]["bool"]["filter"]

        status_filter = next(
            (f for f in filters if "terms" in f and "status.keyword" in f["terms"]),
            None,
        )
        assert status_filter is not None
        assert "not_started" in status_filter["terms"]["status.keyword"]

    @pytest.mark.asyncio
    async def test_run_filters_by_status_error_processing(
        self, retriever, mock_data_client
    ):
        """Test that query filters by 'error_processing' status."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 0}, "hits": []}
        }

        await retriever.run(org_id="org_1")

        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        filters = query["query"]["bool"]["filter"]

        status_filter = next(
            (f for f in filters if "terms" in f and "status.keyword" in f["terms"]),
            None,
        )
        assert "error_processing" in status_filter["terms"]["status.keyword"]

    @pytest.mark.asyncio
    async def test_run_filters_by_org_id(self, retriever, mock_data_client):
        """Test that query filters by organization ID."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 0}, "hits": []}
        }

        await retriever.run(org_id="specific_org_123")

        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        filters = query["query"]["bool"]["filter"]

        org_filter = next(
            (f for f in filters if "term" in f and "org_id.keyword" in f["term"]),
            None,
        )
        assert org_filter is not None
        assert org_filter["term"]["org_id.keyword"] == "specific_org_123"

    # === Sorting Tests ===

    @pytest.mark.asyncio
    async def test_run_sorts_by_claim_create_timestamp_ascending(
        self, retriever, mock_data_client
    ):
        """Test that results are sorted by claim creation timestamp ascending."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 0}, "hits": []}
        }

        await retriever.run(org_id="org_1")

        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        sort = query["sort"]

        assert sort[0]["claim_create_timestamp"]["order"] == "asc"

    # === Error Handling Tests ===

    @pytest.mark.asyncio
    async def test_run_handles_data_service_unavailable_404(
        self, retriever, mock_data_client
    ):
        """Test handling when index doesn't exist (404)."""
        error_msg = "404 Not Found"
        mock_data_client.search_docs.side_effect = DataServiceUnavailable(error_msg)

        result = await retriever.run(org_id="org_1")

        assert result["claims"] == []
        assert result["has_more"] is False
        assert result["total_count"] == 0

    @pytest.mark.asyncio
    async def test_run_handles_data_service_unavailable_not_found(
        self, retriever, mock_data_client
    ):
        """Test handling when index not found."""
        mock_data_client.search_docs.side_effect = DataServiceUnavailable(
            "Index not found"
        )

        result = await retriever.run(org_id="org_1")

        assert result["claims"] == []

    @pytest.mark.asyncio
    async def test_run_reraises_other_data_service_errors(
        self, retriever, mock_data_client
    ):
        """Test that other DataServiceUnavailable errors are re-raised."""
        mock_data_client.search_docs.side_effect = DataServiceUnavailable(
            "Connection timeout"
        )

        with pytest.raises(DataServiceUnavailable):
            await retriever.run(org_id="org_1")

    @pytest.mark.asyncio
    async def test_run_reraises_generic_exceptions(self, retriever, mock_data_client):
        """Test that generic exceptions are re-raised."""
        mock_data_client.search_docs.side_effect = RuntimeError("Unexpected error")

        with pytest.raises(RuntimeError):
            await retriever.run(org_id="org_1")

    @pytest.mark.asyncio
    async def test_run_handles_missing_source(self, retriever, mock_data_client):
        """Test handling when response has no _source."""
        mock_data_client.search_docs.return_value = {
            "hits": {
                "total": {"value": 2},
                "hits": [
                    {"_id": "doc_1"},  # Missing _source
                    {
                        "_id": "doc_2",
                        "_source": {
                            "claim_id": "claim_2",
                            "trans_id": "trans_2",
                            "claim_create_timestamp": datetime.now().isoformat(),
                            "denial_timestamp": datetime.now().isoformat(),
                            "org_id": "org_1",
                            "status": "not_started",
                        },
                    },
                ],
            }
        }

        result = await retriever.run(org_id="org_1")

        # Should skip malformed entry and include valid one
        assert len(result["claims"]) == 1
        assert result["claims"][0].claim_id == "claim_2"

    @pytest.mark.asyncio
    async def test_run_handles_malformed_claim_data(self, retriever, mock_data_client):
        """Test handling when claim data is malformed."""
        mock_data_client.search_docs.return_value = {
            "hits": {
                "total": {"value": 2},
                "hits": [
                    {
                        "_id": "doc_1",
                        "_source": {"claim_id": "claim_1"},  # Missing required fields
                    },
                    {
                        "_id": "doc_2",
                        "_source": {
                            "claim_id": "claim_2",
                            "trans_id": "trans_2",
                            "claim_create_timestamp": datetime.now().isoformat(),
                            "denial_timestamp": datetime.now().isoformat(),
                            "org_id": "org_1",
                            "status": "not_started",
                        },
                    },
                ],
            }
        }

        result = await retriever.run(org_id="org_1")

        # Should skip malformed and include valid
        assert len(result["claims"]) == 1

    # === Default Client Tests ===

    @pytest.mark.asyncio
    async def test_run_with_default_data_client(self):
        """Test that retriever creates default DataServiceClient if not provided."""
        client_path = "app.components.gateways.claim_processing.DataServiceClient"
        with patch(client_path) as mock_class:
            mock_instance = AsyncMock()
            mock_class.return_value = mock_instance
            mock_instance.search_docs.return_value = {
                "hits": {"total": {"value": 0}, "hits": []}
            }

            retriever = ClaimProcessingElasticRetrieverNode()
            await retriever.run(org_id="org_1")

            mock_class.assert_called_once_with(timeout=30)

    # === Index Tests ===

    @pytest.mark.asyncio
    async def test_run_targets_correct_index(self, retriever, mock_data_client):
        """Test that run queries the correct index."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 0}, "hits": []}
        }

        await retriever.run(org_id="org_1")

        call_args = mock_data_client.search_docs.call_args
        assert call_args[1]["index"] == "claim_processing"

    # === Large Batch Tests ===

    @pytest.mark.asyncio
    async def test_run_with_large_batch(self, retriever, mock_data_client):
        """Test with large batch of results."""
        claims_data = [
            {
                "_id": f"doc_{i}",
                "_source": {
                    "claim_id": f"claim_{i}",
                    "trans_id": f"trans_{i}",
                    "claim_create_timestamp": datetime.now().isoformat(),
                    "denial_timestamp": datetime.now().isoformat(),
                    "org_id": "org_1",
                    "status": "not_started",
                },
            }
            for i in range(100)
        ]

        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 100}, "hits": claims_data}
        }

        result = await retriever.run(org_id="org_1", batch_size=100)

        assert len(result["claims"]) == 100
        assert result["has_more"] is False
        assert result["total_count"] == 100

    # === Pagination Scenarios Tests ===

    @pytest.mark.asyncio
    async def test_run_pagination_first_page(self, retriever, mock_data_client):
        """Test pagination on first page."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 250}, "hits": []}
        }

        result = await retriever.run(org_id="org_1", batch_size=100, offset=0)

        assert result["has_more"] is True

    @pytest.mark.asyncio
    async def test_run_pagination_middle_page(self, retriever, mock_data_client):
        """Test pagination on middle page."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 250}, "hits": []}
        }

        result = await retriever.run(org_id="org_1", batch_size=100, offset=100)

        assert result["has_more"] is True

    @pytest.mark.asyncio
    async def test_run_pagination_last_page(self, retriever, mock_data_client):
        """Test pagination on last page."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 250}, "hits": []}
        }

        result = await retriever.run(org_id="org_1", batch_size=100, offset=200)

        assert result["has_more"] is False

    @pytest.mark.asyncio
    async def test_run_pagination_beyond_total(self, retriever, mock_data_client):
        """Test pagination offset beyond total count."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 100}, "hits": []}
        }

        result = await retriever.run(org_id="org_1", batch_size=100, offset=150)

        assert result["has_more"] is False

    # === Edge Cases Tests ===

    @pytest.mark.asyncio
    async def test_run_empty_hits_response(self, retriever, mock_data_client):
        """Test handling of empty hits response."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 0}, "hits": []}
        }

        result = await retriever.run(org_id="org_1")

        assert result["claims"] == []
        assert result["has_more"] is False
        assert result["total_count"] == 0

    @pytest.mark.asyncio
    async def test_run_missing_total_count(self, retriever, mock_data_client):
        """Test handling when total count is missing."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        result = await retriever.run(org_id="org_1")

        assert result["total_count"] == 0

    @pytest.mark.asyncio
    async def test_run_batch_size_one(self, retriever, mock_data_client):
        """Test with batch size of one."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 10}, "hits": []}
        }

        result = await retriever.run(org_id="org_1", batch_size=1)

        assert result["has_more"] is True
        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        assert query["size"] == 1

    @pytest.mark.asyncio
    async def test_run_very_large_batch_size(self, retriever, mock_data_client):
        """Test with very large batch size."""
        mock_data_client.search_docs.return_value = {
            "hits": {"total": {"value": 1000}, "hits": []}
        }

        await retriever.run(org_id="org_1", batch_size=10000)

        call_args = mock_data_client.search_docs.call_args
        query = call_args[1]["query_body"]
        assert query["size"] == 10000

    @pytest.mark.asyncio
    async def test_run_preserves_claim_attributes(self, retriever, mock_data_client):
        """Test that all claim attributes are preserved."""
        mock_data_client.search_docs.return_value = {
            "hits": {
                "total": {"value": 1},
                "hits": [
                    {
                        "_id": "doc_1",
                        "_source": {
                            "claim_id": "claim_1",
                            "trans_id": "trans_1",
                            "claim_create_timestamp": "2024-01-01T00:00:00",
                            "denial_timestamp": "2024-01-02T00:00:00",
                            "org_id": "org_1",
                            "status": "not_started",
                            "extra_field": "extra_value",
                        },
                    }
                ],
            }
        }

        result = await retriever.run(org_id="org_1")

        claim = result["claims"][0]
        assert claim.claim_id == "claim_1"
        assert claim.trans_id == "trans_1"
        assert claim.org_id == "org_1"
        assert claim.status == "not_started"
        assert claim.es_doc_id == "doc_1"

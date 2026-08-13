"""Tests for write-off ratio component nodes."""

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.components.gateways.writeoff_ratio import (
    WriteoffRetrieverNode,
    WriteoffWriterNode,
)
from app.components.processors.writeoff_ratio import WriteoffComputeNode


class TestWriteoffRetrieverNode:
    """Test the WriteoffRetrieverNode component."""

    def test_initialization(self):
        """Test WriteoffRetrieverNode initialization."""
        mock_data_client = MagicMock()
        node = WriteoffRetrieverNode(
            data_client=mock_data_client,
            index="test_index",
            size=50,
        )
        assert node.data_client is mock_data_client
        assert node.index == "test_index"
        assert node.size == 50
        assert node.writeoff_field == "write_off_ratio"
        assert node.source_fields == ["services"]

    def test_initialization_with_custom_params(self):
        """Test WriteoffRetrieverNode with custom parameters."""
        mock_data_client = MagicMock()
        node = WriteoffRetrieverNode(
            data_client=mock_data_client,
            index="claims",
            size=200,
            writeoff_field="custom_writeoff",
            source_fields=["services", "id"],
            track_total_hits=True,
        )
        assert node.size == 200
        assert node.writeoff_field == "custom_writeoff"
        assert node.source_fields == ["services", "id"]
        assert node.track_total_hits is True

    def test_run_raises_to_enforce_async_usage(self):
        """Test that run() enforces async usage."""
        mock_data_client = MagicMock()
        node = WriteoffRetrieverNode(
            data_client=mock_data_client,
            index="test_index",
        )

        with pytest.raises(NotImplementedError):
            node.run()  # type: ignore[func-returns-value]

    @pytest.mark.asyncio
    async def test_run_async_returns_es_response(self):
        """Test that run_async method returns es_response."""
        expected_response = {
            "hits": {"hits": [{"_id": "1", "_source": {"services": []}}]}
        }
        mock_data_client = MagicMock()
        mock_data_client.search_docs = AsyncMock(return_value=expected_response)

        node = WriteoffRetrieverNode(
            data_client=mock_data_client,
            index="test_index",
        )
        result = await node.run_async()

        assert "es_response" in result
        assert result["es_response"] == expected_response
        mock_data_client.search_docs.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_builds_correct_query(self):
        """Test that run_async method builds correct search query."""
        mock_data_client = MagicMock()
        mock_data_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})

        node = WriteoffRetrieverNode(
            data_client=mock_data_client,
            index="test_index",
            size=100,
            writeoff_field="write_off_ratio",
        )
        await node.run_async()

        # Verify search_docs was called with correct parameters
        mock_data_client.search_docs.assert_awaited_once()
        _, _, call_kwargs = mock_data_client.search_docs.mock_calls[0]
        assert call_kwargs["index"] == "test_index"
        body = call_kwargs["query_body"]
        assert body["size"] == 100
        assert "query" in body


class TestWriteoffComputeNode:
    """Test the WriteoffComputeNode component."""

    def test_initialization(self):
        """Test WriteoffComputeNode initialization."""
        node = WriteoffComputeNode()
        assert isinstance(node, WriteoffComputeNode)

    def test_run_empty_response(self):
        """Test compute node with empty ES response."""
        node = WriteoffComputeNode()
        result = node.run(es_response={"hits": {"hits": []}})

        assert "writeoff_ratios" in result
        assert result["writeoff_ratios"] == {}

    def test_run_single_claim_zero_billed(self):
        """Test compute with claim that has no billed amount."""
        node = WriteoffComputeNode()
        es_response = {
            "hits": {
                "hits": [
                    {
                        "_id": "claim_1",
                        "_source": {
                            "services": [
                                {
                                    "payment": {
                                        "billed_amount": 0,
                                        "paid_amount": 0,
                                        "allowed_amount": 0,
                                    }
                                }
                            ]
                        },
                    }
                ]
            }
        }
        result = node.run(es_response=es_response)

        assert result["writeoff_ratios"]["claim_1"] == 0.0

    def test_run_single_claim_with_writeoff(self):
        """Test compute with claim that has write-off adjustment."""
        node = WriteoffComputeNode()
        es_response = {
            "hits": {
                "hits": [
                    {
                        "_id": "claim_1",
                        "_source": {
                            "services": [
                                {
                                    "payment": {
                                        "billed_amount": 100.0,
                                        "paid_amount": 80.0,
                                        "allowed_amount": 80.0,
                                    },
                                    "adjustments": [
                                        {
                                            "amount": 20.0,
                                            "nature": "write-off",
                                        }
                                    ],
                                }
                            ]
                        },
                    }
                ]
            }
        }
        result = node.run(es_response=es_response)

        # write-off ratio = (100 - 80 + 20) / 100 = 0.4 = 40.0%
        assert result["writeoff_ratios"]["claim_1"] == 40.0

    def test_run_multiple_claims(self):
        """Test compute with multiple claims."""
        node = WriteoffComputeNode()
        es_response = {
            "hits": {
                "hits": [
                    {
                        "_id": "claim_1",
                        "_source": {
                            "services": [
                                {
                                    "payment": {
                                        "billed_amount": 100.0,
                                        "paid_amount": 100.0,
                                        "allowed_amount": 100.0,
                                    }
                                }
                            ]
                        },
                    },
                    {
                        "_id": "claim_2",
                        "_source": {
                            "services": [
                                {
                                    "payment": {
                                        "billed_amount": 200.0,
                                        "paid_amount": 100.0,
                                        "allowed_amount": 100.0,
                                    }
                                }
                            ]
                        },
                    },
                ]
            }
        }
        result = node.run(es_response=es_response)

        assert result["writeoff_ratios"]["claim_1"] == 0.0
        # Ratio = (200 - 100) / 200 = 0.5 = 50.0%
        assert result["writeoff_ratios"]["claim_2"] == 50.0

    def test_run_skips_malformed_hits(self):
        """Test compute skips hits without ID."""
        node = WriteoffComputeNode()
        es_response = {
            "hits": {
                "hits": [
                    {"_source": {"services": []}},  # No _id
                    {
                        "_id": "claim_1",
                        "_source": {
                            "services": [
                                {
                                    "payment": {
                                        "billed_amount": 100.0,
                                        "paid_amount": 100.0,
                                        "allowed_amount": 100.0,
                                    }
                                }
                            ]
                        },
                    },
                ]
            }
        }
        result = node.run(es_response=es_response)

        assert "claim_1" in result["writeoff_ratios"]
        assert len(result["writeoff_ratios"]) == 1

    def test_run_handles_missing_service_fields(self):
        """Test compute handles missing payment fields."""
        node = WriteoffComputeNode()
        es_response = {
            "hits": {
                "hits": [
                    {
                        "_id": "claim_1",
                        "_source": {
                            "services": [
                                {
                                    "payment": {
                                        "billed_amount": 100.0,
                                    }
                                }
                            ]
                        },
                    }
                ]
            }
        }
        result = node.run(es_response=es_response)

        # Should handle missing fields gracefully
        assert "claim_1" in result["writeoff_ratios"]
        ratio = result["writeoff_ratios"]["claim_1"]
        assert isinstance(ratio, float)

    def test_run_contractual_adjustment_type(self):
        """Test compute recognizes contractual adjustments by type."""
        node = WriteoffComputeNode()
        es_response = {
            "hits": {
                "hits": [
                    {
                        "_id": "claim_1",
                        "_source": {
                            "services": [
                                {
                                    "payment": {
                                        "billed_amount": 100.0,
                                        "paid_amount": 80.0,
                                        "allowed_amount": 80.0,
                                    },
                                    "adjustments": [
                                        {
                                            "amount": 10.0,
                                            "type": "contractual",
                                        }
                                    ],
                                }
                            ]
                        },
                    }
                ]
            }
        }
        result = node.run(es_response=es_response)

        # write-off ratio = (100 - 80 + 10) / 100 = 0.3 = 30.0%
        assert result["writeoff_ratios"]["claim_1"] == 30.0

    def test_run_multiple_services_per_claim(self):
        """Test compute with claim having multiple services."""
        node = WriteoffComputeNode()
        es_response = {
            "hits": {
                "hits": [
                    {
                        "_id": "claim_1",
                        "_source": {
                            "services": [
                                {
                                    "payment": {
                                        "billed_amount": 100.0,
                                        "paid_amount": 50.0,
                                        "allowed_amount": 80.0,
                                    }
                                },
                                {
                                    "payment": {
                                        "billed_amount": 100.0,
                                        "paid_amount": 50.0,
                                        "allowed_amount": 80.0,
                                    }
                                },
                            ]
                        },
                    }
                ]
            }
        }
        result = node.run(es_response=es_response)

        # Total billed = 200, Total allowed = 160
        # Base writeoffs = 200 - 160 = 40
        # Ratio = 40 / 200 = 0.2 = 20.0%
        assert result["writeoff_ratios"]["claim_1"] == 20.0


class TestWriteoffWriterNode:
    """Test the WriteoffWriterNode component."""

    def test_initialization(self):
        """Test WriteoffWriterNode initialization."""
        mock_data_client = MagicMock()
        node = WriteoffWriterNode(
            data_client=mock_data_client,
            index="test_index",
        )
        assert node.data_client is mock_data_client
        assert node.index == "test_index"
        assert node.writeoff_field == "write_off_ratio"

    def test_initialization_with_custom_writeoff_field(self):
        """Test WriteoffWriterNode with custom writeoff field."""
        mock_data_client = MagicMock()
        node = WriteoffWriterNode(
            data_client=mock_data_client,
            index="claims",
            writeoff_field="custom_ratio",
        )
        assert node.writeoff_field == "custom_ratio"

    def test_run_raises_to_enforce_async_usage(self):
        """Test that run() enforces async usage."""
        mock_data_client = MagicMock()
        node = WriteoffWriterNode(
            data_client=mock_data_client,
            index="test_index",
        )

        with pytest.raises(NotImplementedError):
            node.run(writeoff_ratios={}, es_response={"hits": {"hits": []}})  # type: ignore[arg-type]

    @pytest.mark.asyncio
    async def test_run_async_empty_ratios(self):
        """Test writer node with empty ratios."""
        mock_data_client = MagicMock()
        node = WriteoffWriterNode(
            data_client=mock_data_client,
            index="test_index",
        )
        result = await node.run_async(
            writeoff_ratios={}, es_response={"hits": {"hits": []}}
        )

        assert "write_results" in result
        assert result["write_results"]["documents_written"] == 0
        assert result["write_results"]["doc_ids"] == []

    @pytest.mark.asyncio
    async def test_run_async_writes_single_ratio(self):
        """Test writer writes a single computed ratio via partial update."""
        mock_data_client = MagicMock()
        mock_data_client.update_document = AsyncMock(return_value={"result": "updated"})

        node = WriteoffWriterNode(
            data_client=mock_data_client,
            index="test_index",
        )

        writeoff_ratios = {"claim_1": 25.5}
        es_response = {"hits": {"hits": []}}

        result = await node.run_async(
            writeoff_ratios=writeoff_ratios, es_response=es_response
        )

        assert result["write_results"]["documents_written"] == 1
        assert result["write_results"]["doc_ids"] == ["claim_1"]
        # Verify DataServiceClient.update_document was called with correct parameters
        mock_data_client.update_document.assert_awaited_once()
        _, _, call_kwargs = mock_data_client.update_document.mock_calls[0]
        assert call_kwargs["index"] == "test_index"
        assert call_kwargs["doc_id"] == "claim_1"
        assert call_kwargs["document_body"]["doc"]["write_off_ratio"] == 25.5

    @pytest.mark.asyncio
    async def test_run_async_writes_multiple_ratios(self):
        """Test writer writes multiple computed ratios via partial updates."""
        mock_data_client = MagicMock()
        mock_data_client.update_document = AsyncMock(return_value={"result": "updated"})

        node = WriteoffWriterNode(
            data_client=mock_data_client,
            index="test_index",
        )

        writeoff_ratios = {
            "claim_1": 25.5,
            "claim_2": 50.0,
            "claim_3": 0.0,
        }
        es_response = {"hits": {"hits": []}}

        result = await node.run_async(
            writeoff_ratios=writeoff_ratios, es_response=es_response
        )

        assert result["write_results"]["documents_written"] == 3
        assert set(result["write_results"]["doc_ids"]) == {
            "claim_1",
            "claim_2",
            "claim_3",
        }
        # Verify update_document was called for each document
        assert mock_data_client.update_document.await_count == 3

    @pytest.mark.asyncio
    async def test_run_async_partial_updates_preserve_context(self):
        """Test that partial updates preserve existing document context."""
        mock_data_client = MagicMock()
        mock_data_client.update_document = AsyncMock(return_value={"result": "updated"})

        node = WriteoffWriterNode(
            data_client=mock_data_client,
            index="test_index",
            writeoff_field="custom_field",
        )

        writeoff_ratios = {"claim_1": 42.5}
        es_response = {"hits": {"hits": []}}

        await node.run_async(writeoff_ratios=writeoff_ratios, es_response=es_response)

        # Verify update_document was called with partial doc (not full replacement)
        _, _, call_kwargs = mock_data_client.update_document.mock_calls[0]
        update_body = call_kwargs["document_body"]
        # Should use "doc" for partial update, not full replacement
        assert "doc" in update_body
        assert update_body["doc"]["custom_field"] == 42.5
        # Only the new field should be included in the partial update
        assert len(update_body["doc"]) == 1

    @pytest.mark.asyncio
    async def test_run_async_handles_update_failures(self):
        """Test writer handles update failures from Data Service."""
        mock_data_client = MagicMock()
        mock_data_client.update_document = AsyncMock(
            side_effect=Exception("Data service failed")
        )

        node = WriteoffWriterNode(
            data_client=mock_data_client,
            index="test_index",
        )

        writeoff_ratios = {"claim_1": 25.5}
        es_response = {"hits": {"hits": []}}

        with pytest.raises(RuntimeError, match="Failed to update.*documents"):
            await node.run_async(
                writeoff_ratios=writeoff_ratios, es_response=es_response
            )

"""Tests for plan mapping gateway components."""

import asyncio
from unittest.mock import AsyncMock, patch

import pytest
from haystack.dataclasses import Document

from app.models.plan_mapping import AugmentedQuery, MappingResult
from app.pipelines.plan_mapping.gateways import (
    PLAN_CORPUS_INDEX,
    PLAN_MAPPINGS_INDEX,
    CARRetrieverNode,
    MappingCacheReaderNode,
    MappingCacheWriterNode,
    normalize_plan_name,
)

# ── normalize_plan_name ───────────────────────────────────────────────────────


class TestNormalizePlanName:
    """Tests for the normalize_plan_name utility function."""

    def test_lowercases(self):
        """Input should be fully lowercased."""
        assert normalize_plan_name("Aetna Medicare PPO") == "aetna medicare ppo"

    def test_strips_special_characters(self):
        """Special characters should be stripped, leaving only alphanumerics."""
        assert (
            normalize_plan_name("UHC (Medicare) Advantage!") == "uhc medicare advantage"
        )

    def test_collapses_whitespace(self):
        """Multiple spaces should be collapsed to a single space."""
        assert (
            normalize_plan_name("Blue  Cross   Blue Shield") == "blue cross blue shield"
        )

    def test_empty_string(self):
        """Empty string should return empty string."""
        assert normalize_plan_name("") == ""

    def test_only_special_chars(self):
        """String of only special characters should return empty string."""
        assert normalize_plan_name("!!!---") == ""

    def test_alphanumeric_preserved(self):
        """Alphanumeric characters should be preserved (lowercased)."""
        assert normalize_plan_name("Plan123") == "plan123"


# ── MappingCacheReaderNode ────────────────────────────────────────────────────


class TestMappingCacheReaderNode:
    """Tests for MappingCacheReaderNode async component."""

    def test_default_index(self):
        """Node should default to PLAN_MAPPINGS_INDEX."""
        node = MappingCacheReaderNode()
        assert node.index == PLAN_MAPPINGS_INDEX

    def test_run_raises_not_implemented(self):
        """Synchronous run() must raise NotImplementedError."""
        node = MappingCacheReaderNode()
        with pytest.raises(NotImplementedError):
            node.run(raw_plan_name="test")

    def test_cache_hit_returns_mapping_result(self):
        """Cache hit should return a MappingResult with cached=True in the 'hit' key."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(
            return_value={
                "hits": {
                    "hits": [
                        {
                            "_source": {
                                "plan_id": "abc-123",
                                "plan_name": "Aetna Medicare",
                                "score": 0.95,
                                "status": "SUCCESS",
                            }
                        }
                    ]
                }
            }
        )
        mock_es.close = AsyncMock()

        node = MappingCacheReaderNode(data_client=mock_es)
        result = asyncio.run(node.run_async(raw_plan_name="Aetna Medicare PPO"))

        assert "hit" in result
        assert result["hit"].plan_id == "abc-123"
        assert result["hit"].plan_name == "Aetna Medicare"
        assert result["hit"].cached is True

    def test_cache_miss_returns_raw_name(self):
        """Cache miss should return the raw plan name via the 'miss' key."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
        mock_es.close = AsyncMock()

        node = MappingCacheReaderNode(data_client=mock_es)
        result = asyncio.run(node.run_async(raw_plan_name="Unknown Plan"))

        assert "miss" in result
        assert result["miss"] == "Unknown Plan"

    def test_query_includes_normalized_name(self):
        """ES query should include the normalized plan name as a term filter."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
        mock_es.close = AsyncMock()

        node = MappingCacheReaderNode(data_client=mock_es)
        asyncio.run(node.run_async(raw_plan_name="Aetna Medicare PPO"))

        call_kwargs = mock_es.search_docs.call_args[1]
        query = call_kwargs["query_body"]
        must = query["query"]["bool"]["must"]
        term_clause = next(c for c in must if "term" in c)
        assert term_clause["term"]["normalized_plan_name"] == "aetna medicare ppo"

    def test_payer_number_id_added_to_query_when_provided(self):
        """payer_number_id should add a term filter to the ES query when provided."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
        mock_es.close = AsyncMock()

        node = MappingCacheReaderNode(data_client=mock_es)
        asyncio.run(node.run_async(raw_plan_name="Plan X", payer_number_id="PN001"))

        call_kwargs = mock_es.search_docs.call_args[1]
        must = call_kwargs["query_body"]["query"]["bool"]["must"]
        payer_clause = next(
            (c for c in must if "term" in c and "payer_number_id" in c["term"]), None
        )
        assert payer_clause is not None
        assert payer_clause["term"]["payer_number_id"] == "PN001"

    def test_es_error_returns_miss(self):
        """ES exception should be swallowed and return a miss result."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(side_effect=Exception("ES unavailable"))
        mock_es.close = AsyncMock()

        node = MappingCacheReaderNode(data_client=mock_es)
        result = asyncio.run(node.run_async(raw_plan_name="Some Plan"))

        assert "miss" in result


# ── MappingCacheWriterNode ────────────────────────────────────────────────────


class TestMappingCacheWriterNode:
    """Tests for MappingCacheWriterNode async component."""

    def test_run_raises_not_implemented(self):
        """Synchronous run() must raise NotImplementedError."""
        node = MappingCacheWriterNode()
        with pytest.raises(NotImplementedError):
            node.run(result=MappingResult(status="SUCCESS", score=1.0))

    def test_success_result_is_written(self):
        """SUCCESS result should trigger a create_document call."""
        mock_es = AsyncMock()
        mock_es.create_document = AsyncMock()
        mock_es.close = AsyncMock()

        node = MappingCacheWriterNode(data_client=mock_es)
        mapping = MappingResult(
            plan_id="abc-123",
            plan_name="Aetna Medicare",
            score=0.92,
            status="SUCCESS",
            raw_plan_name="Aetna Medicare PPO",
        )
        result = asyncio.run(node.run_async(result=mapping))

        mock_es.create_document.assert_awaited_once()
        assert result["result"].plan_id == "abc-123"

    def test_no_match_result_is_not_written(self):
        """NO_MATCH result should not write to the cache index."""
        mock_es = AsyncMock()
        mock_es.create_document = AsyncMock()
        mock_es.close = AsyncMock()

        node = MappingCacheWriterNode(data_client=mock_es)
        mapping = MappingResult(status="NO_MATCH", score=0.0, raw_plan_name="Unknown")
        asyncio.run(node.run_async(result=mapping))

        mock_es.create_document.assert_not_awaited()

    def test_needs_review_result_is_not_written(self):
        """NEEDS_REVIEW result should not write to the cache index."""
        mock_es = AsyncMock()
        mock_es.create_document = AsyncMock()
        mock_es.close = AsyncMock()

        node = MappingCacheWriterNode(data_client=mock_es)
        mapping = MappingResult(
            status="NEEDS_REVIEW", score=0.5, raw_plan_name="Ambiguous Plan"
        )
        asyncio.run(node.run_async(result=mapping))

        mock_es.create_document.assert_not_awaited()

    def test_result_without_plan_id_is_not_written(self):
        """SUCCESS result without a plan_id should not write to cache."""
        mock_es = AsyncMock()
        mock_es.create_document = AsyncMock()
        mock_es.close = AsyncMock()

        node = MappingCacheWriterNode(data_client=mock_es)
        mapping = MappingResult(plan_id=None, status="SUCCESS", score=0.9)
        asyncio.run(node.run_async(result=mapping))

        mock_es.create_document.assert_not_awaited()

    def test_written_doc_contains_normalized_name(self):
        """Written cache document should include the normalized plan name."""
        mock_es = AsyncMock()
        mock_es.create_document = AsyncMock()
        mock_es.close = AsyncMock()

        node = MappingCacheWriterNode(data_client=mock_es)
        mapping = MappingResult(
            plan_id="p1",
            plan_name="Aetna Medicare",
            score=0.9,
            status="SUCCESS",
            raw_plan_name="Aetna Medicare PPO!",
        )
        asyncio.run(node.run_async(result=mapping))

        doc_body = mock_es.create_document.call_args[1]["document_body"]
        assert doc_body["normalized_plan_name"] == "aetna medicare ppo"

    def test_create_document_exception_is_swallowed_and_result_returned(self):
        """If create_document raises, swallow error and return result."""
        mock_es = AsyncMock()
        mock_es.create_document = AsyncMock(side_effect=Exception("ES write failed"))
        mock_es.close = AsyncMock()

        node = MappingCacheWriterNode(data_client=mock_es)
        mapping = MappingResult(
            plan_id="p1",
            plan_name="Aetna Medicare",
            score=1.0,
            status="SUCCESS",
            raw_plan_name="Aetna Medicare PPO",
        )
        result = asyncio.run(node.run_async(result=mapping))

        # Exception should not propagate; result should still be returned
        assert result["result"].plan_id == "p1"


# ── CARRetrieverNode ──────────────────────────────────────────────────────────


class TestCARRetrieverNode:
    """Tests for CARRetrieverNode async component."""

    def test_default_index(self):
        """Node should default to PLAN_CORPUS_INDEX."""
        node = CARRetrieverNode()
        assert node.index == PLAN_CORPUS_INDEX

    def test_run_raises_not_implemented(self):
        """Synchronous run() must raise NotImplementedError."""
        node = CARRetrieverNode()
        with pytest.raises(NotImplementedError):
            node.run()

    def test_missing_inputs_returns_empty_documents(self):
        """None inputs for augmented_query and raw_plan_name should return []."""
        node = CARRetrieverNode()
        result = asyncio.run(node.run_async(augmented_query=None, raw_plan_name=None))
        assert result["documents"] == []

    def test_returns_haystack_documents(self):
        """Retrieved ES hits should be returned as Haystack Document objects."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(
            return_value={
                "hits": {
                    "hits": [
                        {
                            "_id": "plan-1",
                            "_score": 12.5,
                            "_source": {
                                "doc_text": "Aetna Medicare PPO plan",
                                "original_name": "Aetna Medicare PPO",
                                "original_id": "plan-1",
                            },
                        }
                    ]
                }
            }
        )
        mock_es.close = AsyncMock()

        query = AugmentedQuery(
            definition="Medicare Advantage plan by Aetna",
            keywords=["aetna", "medicare", "advantage"],
            regex_positive="aetna.*medicare",
        )
        node = CARRetrieverNode(data_client=mock_es)
        result = asyncio.run(
            node.run_async(
                augmented_query=query,
                raw_plan_name="Aetna Medicare PPO",
            )
        )

        assert len(result["documents"]) == 1
        doc = result["documents"][0]
        assert isinstance(doc, Document)
        assert doc.id == "plan-1"
        assert doc.meta["plan_name"] == "Aetna Medicare PPO"
        assert doc.score == 12.5

    def test_query_text_includes_all_signals(self):
        """Query text should combine raw name, payer ID, and augmented definition."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
        mock_es.close = AsyncMock()

        query = AugmentedQuery(
            definition="commercial HMO plan",
            keywords=["cigna", "hmo"],
            regex_positive="cigna.*hmo",
        )
        node = CARRetrieverNode(data_client=mock_es)
        asyncio.run(
            node.run_async(
                augmented_query=query,
                raw_plan_name="Cigna HMO",
                payer_number_id="PN999",
            )
        )

        call_kwargs = mock_es.search_docs.call_args[1]
        query_text = call_kwargs["query_body"]["query"]["bool"]["must"][0]["match"][
            "doc_text"
        ]["query"]
        assert "Cigna HMO" in query_text
        assert "PN999" in query_text
        assert "commercial HMO plan" in query_text

    def test_regex_fallback_on_invalid_regex(self):
        """If the first search raises (bad regex), retries without regex clause."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(
            side_effect=[Exception("invalid regex"), {"hits": {"hits": []}}]
        )
        mock_es.close = AsyncMock()

        query = AugmentedQuery(
            definition="some plan",
            keywords=["plan"],
            regex_positive="[invalid",
        )
        node = CARRetrieverNode(data_client=mock_es)
        result = asyncio.run(
            node.run_async(
                augmented_query=query,
                raw_plan_name="Some Plan",
            )
        )

        assert mock_es.search_docs.await_count == 2
        assert result["documents"] == []

    def test_es_complete_failure_returns_empty(self):
        """Total ES failure on both attempts should return empty document list."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(side_effect=Exception("ES down"))
        mock_es.close = AsyncMock()

        query = AugmentedQuery(
            definition="plan",
            keywords=["plan"],
            regex_positive="plan",
        )
        node = CARRetrieverNode(data_client=mock_es)
        result = asyncio.run(
            node.run_async(
                augmented_query=query,
                raw_plan_name="Some Plan",
            )
        )

        assert result["documents"] == []

    def test_es_close_called_when_no_data_client_provided(self):
        """es.close() should be called in the finally block with no data_client."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
        mock_es.close = AsyncMock()

        query = AugmentedQuery(
            definition="some plan",
            keywords=["plan"],
            regex_positive="plan",
        )

        with patch(
            "app.pipelines.plan_mapping.gateways.DataServiceClient",
            return_value=mock_es,
        ):
            node = CARRetrieverNode()  # no data_client
            asyncio.run(
                node.run_async(
                    augmented_query=query,
                    raw_plan_name="Some Plan",
                )
            )

        mock_es.close.assert_awaited_once()


# ── MappingCacheReaderNode – close in finally ─────────────────────────────────


class TestMappingCacheReaderNodeClose:
    """Tests MappingCacheReaderNode closes es when no data_client."""

    def test_close_called_on_cache_miss_without_data_client(self):
        """es.close() should be called in the finally block on a cache miss."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
        mock_es.close = AsyncMock()

        with patch(
            "app.pipelines.plan_mapping.gateways.DataServiceClient",
            return_value=mock_es,
        ):
            node = MappingCacheReaderNode()  # no data_client
            result = asyncio.run(node.run_async(raw_plan_name="Test Plan"))

        assert "miss" in result
        mock_es.close.assert_awaited_once()

    def test_close_called_on_cache_hit_without_data_client(self):
        """es.close() should be called even when a cache hit is found."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(
            return_value={
                "hits": {
                    "hits": [
                        {
                            "_source": {
                                "plan_id": "p1",
                                "plan_name": "Aetna",
                                "score": 1.0,
                                "status": "SUCCESS",
                            }
                        }
                    ]
                }
            }
        )
        mock_es.close = AsyncMock()

        with patch(
            "app.pipelines.plan_mapping.gateways.DataServiceClient",
            return_value=mock_es,
        ):
            node = MappingCacheReaderNode()
            result = asyncio.run(node.run_async(raw_plan_name="Aetna Medicare PPO"))

        assert "hit" in result
        mock_es.close.assert_awaited_once()

    def test_close_called_on_es_exception_without_data_client(self):
        """es.close() should still be called when the ES lookup raises."""
        mock_es = AsyncMock()
        mock_es.search_docs = AsyncMock(side_effect=Exception("ES down"))
        mock_es.close = AsyncMock()

        with patch(
            "app.pipelines.plan_mapping.gateways.DataServiceClient",
            return_value=mock_es,
        ):
            node = MappingCacheReaderNode()
            result = asyncio.run(node.run_async(raw_plan_name="Test Plan"))

        assert "miss" in result
        mock_es.close.assert_awaited_once()


# ── MappingCacheWriterNode – skip paths ───────────────────────────────────────


class TestMappingCacheWriterNodeSkipPaths:
    """Tests for MappingCacheWriterNode non-SUCCESS and missing plan_id paths."""

    def test_no_match_status_skips_write_and_returns_result(self):
        """NO_MATCH status should skip the cache write and return result unchanged."""
        mock_es = AsyncMock()
        mock_es.create_document = AsyncMock()
        mock_es.close = AsyncMock()

        node = MappingCacheWriterNode(data_client=mock_es)
        mapping = MappingResult(
            status="NO_MATCH", score=0.0, raw_plan_name="Unknown Plan"
        )
        result = asyncio.run(node.run_async(result=mapping))

        mock_es.create_document.assert_not_awaited()
        assert result["result"].status == "NO_MATCH"

    def test_needs_review_status_skips_write_and_returns_result(self):
        """NEEDS_REVIEW status should skip the cache write and return result."""
        mock_es = AsyncMock()
        mock_es.create_document = AsyncMock()
        mock_es.close = AsyncMock()

        node = MappingCacheWriterNode(data_client=mock_es)
        mapping = MappingResult(
            status="NEEDS_REVIEW",
            score=0.5,
            raw_plan_name="Ambiguous Plan",
        )
        result = asyncio.run(node.run_async(result=mapping))

        mock_es.create_document.assert_not_awaited()
        assert result["result"].status == "NEEDS_REVIEW"

    def test_success_without_plan_id_skips_write(self):
        """SUCCESS result with no plan_id should not be written to cache."""
        mock_es = AsyncMock()
        mock_es.create_document = AsyncMock()
        mock_es.close = AsyncMock()

        node = MappingCacheWriterNode(data_client=mock_es)
        mapping = MappingResult(
            plan_id=None, status="SUCCESS", score=0.9, raw_plan_name="Plan A"
        )
        result = asyncio.run(node.run_async(result=mapping))

        mock_es.create_document.assert_not_awaited()
        assert result["result"] is mapping

    def test_close_called_when_no_data_client_on_success_write(self):
        """es.close() should be called after a successful cache write."""
        mock_es = AsyncMock()
        mock_es.create_document = AsyncMock()
        mock_es.close = AsyncMock()

        with patch(
            "app.pipelines.plan_mapping.gateways.DataServiceClient",
            return_value=mock_es,
        ):
            node = MappingCacheWriterNode()  # no data_client
            mapping = MappingResult(
                plan_id="p1",
                plan_name="Aetna",
                score=1.0,
                status="SUCCESS",
                raw_plan_name="Aetna PPO",
            )
            asyncio.run(node.run_async(result=mapping))

        mock_es.close.assert_awaited_once()

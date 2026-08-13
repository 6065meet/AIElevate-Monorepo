"""Tests for denied claims remediation pipeline components."""

from __future__ import annotations

from datetime import datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.models.denied_claims import DeniedClaim, StoredClaim
from app.pipelines import denied_claims_remediation as dcr


@pytest.fixture
def denied_claims() -> list[DeniedClaim]:
    """Provide sample denied claims."""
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


@pytest.fixture
def stored_claims() -> list[StoredClaim]:
    """Provide sample stored claims."""
    return [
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
        StoredClaim(
            claim_id="stored_3",
            trans_id="trans_3",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org_123",
        ),
    ]


@pytest.mark.asyncio
async def test_maybe_await_handles_sync_and_async():
    """_maybe_await should handle both awaitables and values."""

    async def async_value() -> int:
        return 7

    assert await dcr._maybe_await(async_value()) == 7
    assert await dcr._maybe_await(5) == 5


@pytest.mark.asyncio
async def test_claims_presence_gate_reports_counts(denied_claims):
    """ClaimsPresenceGate should return count and has_claims flags."""
    gate = dcr.ClaimsPresenceGate()
    result = await gate.run_async(denied_claims)

    assert result["claim_count"] == 2
    assert result["has_claims"] is True
    assert result["claims"] == denied_claims


@pytest.mark.asyncio
async def test_denied_claims_retriever_adapter_prefers_async():
    """Adapter should call run_async when available."""
    retriever = MagicMock()
    retriever.run_async = AsyncMock(return_value={"claims": ["a"]})

    adapter = dcr.DeniedClaimsRetrieverAdapter(retriever=retriever)
    result = await adapter.run_async(connection_id="c1", org_id="o1")

    retriever.run_async.assert_called_once()
    assert result["claims"] == ["a"]


@pytest.mark.asyncio
async def test_denied_claims_retriever_adapter_uses_sync():
    """Adapter should fall back to sync run when async is missing."""

    class SyncRetriever:
        def run(self, **_kwargs):
            return {"claims": ["b"]}

    retriever = SyncRetriever()

    adapter = dcr.DeniedClaimsRetrieverAdapter(retriever=retriever)
    result = await adapter.run_async(connection_id="c1", org_id="o1")

    assert result["claims"] == ["b"]


@pytest.mark.asyncio
async def test_existing_claims_filter_with_fallback_filters(denied_claims):
    """Filter should return filtered_claims on success."""
    filter_node = MagicMock()
    filter_node.run_async = AsyncMock(
        return_value={"filtered_claims": denied_claims[:1]}
    )

    component = dcr.ExistingClaimsFilterWithFallback(filter_node=filter_node)
    result = await component.run_async(denied_claims, org_id="org_123")

    assert result["filtered_claims"] == denied_claims[:1]
    filter_node.run_async.assert_called_once()


@pytest.mark.asyncio
async def test_existing_claims_filter_with_fallback_returns_all_on_error(
    denied_claims,
):
    """Filter should return all claims on error."""
    filter_node = MagicMock()
    filter_node.run_async = AsyncMock(side_effect=RuntimeError("boom"))

    component = dcr.ExistingClaimsFilterWithFallback(filter_node=filter_node)
    result = await component.run_async(denied_claims, org_id="org_123")

    assert result["filtered_claims"] == denied_claims


@pytest.mark.asyncio
async def test_existing_claims_filter_with_fallback_uses_sync(denied_claims):
    """Filter should support sync run implementations."""

    class SyncFilter:
        def run(self, **_kwargs):
            return {"filtered_claims": denied_claims[:1]}

    component = dcr.ExistingClaimsFilterWithFallback(filter_node=SyncFilter())
    result = await component.run_async(denied_claims, org_id="org_123")

    assert result["filtered_claims"] == denied_claims[:1]


@pytest.mark.asyncio
async def test_elasticsearch_indexing_wait_sleeps_on_stored_claims(stored_claims):
    """Indexing wait should sleep when claims exist."""
    wait_component = dcr.ElasticsearchIndexingWait()

    with patch(
        "app.pipelines.denied_claims_remediation.asyncio.sleep",
        new=AsyncMock(),
    ) as sleep_mock:
        result = await wait_component.run_async(stored_claims[:1])

    sleep_mock.assert_awaited_once_with(3)
    assert result["stored_claims"] == stored_claims[:1]


@pytest.mark.asyncio
async def test_elasticsearch_indexing_wait_skips_sleep_on_empty():
    """Indexing wait should skip sleeping with no claims."""
    wait_component = dcr.ElasticsearchIndexingWait()

    with patch(
        "app.pipelines.denied_claims_remediation.asyncio.sleep",
        new=AsyncMock(),
    ) as sleep_mock:
        result = await wait_component.run_async([])

    sleep_mock.assert_not_called()
    assert result["stored_claims"] == []


@pytest.mark.asyncio
async def test_claims_to_elasticsearch_adapter_prefers_async(denied_claims):
    """Adapter should use async storer when available."""
    storer = MagicMock()
    storer.run_async = AsyncMock(return_value={"stored_claims": ["x"]})

    adapter = dcr.ClaimsToElasticsearchAdapter(storer=storer)
    result = await adapter.run_async(denied_claims)

    storer.run_async.assert_called_once()
    assert result["stored_claims"] == ["x"]


@pytest.mark.asyncio
async def test_claims_to_elasticsearch_adapter_uses_sync(denied_claims):
    """Adapter should use sync storer when async is missing."""

    class SyncStorer:
        def run(self, **_kwargs):
            return {"stored_claims": ["y"]}

    storer = SyncStorer()

    adapter = dcr.ClaimsToElasticsearchAdapter(storer=storer)
    result = await adapter.run_async(denied_claims)

    assert result["stored_claims"] == ["y"]


@pytest.mark.asyncio
async def test_unprocessed_claims_collector_skips_when_no_claims():
    """Collector should short-circuit when should_process is False."""
    retriever = MagicMock()
    retriever.run_async = AsyncMock()

    collector = dcr.UnprocessedClaimsCollector(retriever=retriever)
    result = await collector.run_async(org_id="org_123", should_process=False)

    assert result == {"claims": [], "total_count": 0, "skipped": True}
    retriever.run_async.assert_not_called()


@pytest.mark.asyncio
async def test_unprocessed_claims_collector_paginates(stored_claims):
    """Collector should paginate across multiple pages."""

    async def run_async(org_id: str, batch_size: int, offset: int) -> dict:
        if offset == 0:
            return {
                "claims": stored_claims[:2],
                "has_more": True,
                "total_count": 3,
            }
        return {
            "claims": stored_claims[2:],
            "has_more": False,
            "total_count": 3,
        }

    retriever = MagicMock()
    retriever.run_async = AsyncMock(side_effect=run_async)

    collector = dcr.UnprocessedClaimsCollector(retriever=retriever)
    result = await collector.run_async(org_id="org_123", batch_size=2)

    assert result["claims"] == stored_claims
    assert result["total_count"] == 3
    assert result["skipped"] is False
    assert retriever.run_async.call_count == 2


@pytest.mark.asyncio
async def test_unprocessed_claims_collector_uses_sync(stored_claims):
    """Collector should support sync retrievers."""

    class SyncRetriever:
        def __init__(self):
            self.calls = 0

        def run(self, **_kwargs):
            self.calls += 1
            return {
                "claims": stored_claims,
                "has_more": False,
                "total_count": len(stored_claims),
            }

    retriever = SyncRetriever()
    collector = dcr.UnprocessedClaimsCollector(retriever=retriever)
    result = await collector.run_async(org_id="org_123", batch_size=2)

    assert result["claims"] == stored_claims
    assert result["total_count"] == len(stored_claims)
    assert retriever.calls == 1


@pytest.mark.asyncio
async def test_claims_processor_handles_empty_list():
    """ClaimsProcessor should return zeros for empty input."""
    processor = dcr.ClaimsProcessor()
    result = await processor.run_async([], connection_id="conn_1")

    assert result["processed_claims"] == 0
    assert result["successful_claims"] == 0
    assert result["failed_claims"] == 0
    assert result["results"] == []


@pytest.mark.asyncio
async def test_claims_processor_aggregates_results(stored_claims):
    """ClaimsProcessor should aggregate completed/partial/failed results."""
    side_effects = [
        {"claim_id": "stored_1", "status": "completed"},
        {"claim_id": "stored_2", "status": "partial", "error": "minor"},
        {"claim_id": "stored_3", "status": "failed", "error": "boom"},
    ]

    class DummyProcessor:
        def __init__(self):
            self._result = side_effects.pop(0)

        async def run_async(self, **_kwargs):
            return self._result

    with patch(
        "app.pipelines.denied_claims_remediation.unified_claim_processor.UnifiedClaimProcessor",
        DummyProcessor,
    ):
        processor = dcr.ClaimsProcessor()
        result = await processor.run_async(
            stored_claims,
            connection_id="conn_123",
            max_concurrent=2,
        )

    assert result["processed_claims"] == 3
    assert result["successful_claims"] == 2
    assert result["failed_claims"] == 1
    assert len(result["results"]) == 3


@pytest.mark.asyncio
async def test_claims_processor_records_exception(stored_claims):
    """ClaimsProcessor should record failures on exceptions."""
    side_effects = [
        {"claim_id": "stored_1", "status": "completed"},
        RuntimeError("unexpected"),
        {"claim_id": "stored_3", "status": "completed"},
    ]

    class DummyProcessor:
        def __init__(self):
            self._result = side_effects.pop(0)

        async def run_async(self, **_kwargs):
            if isinstance(self._result, Exception):
                raise self._result
            return self._result

    with patch(
        "app.pipelines.denied_claims_remediation.unified_claim_processor.UnifiedClaimProcessor",
        DummyProcessor,
    ):
        processor = dcr.ClaimsProcessor()
        result = await processor.run_async(
            stored_claims,
            connection_id="conn_123",
        )

    assert result["processed_claims"] == 3
    assert result["failed_claims"] == 1
    failed_results = [item for item in result["results"] if item["status"] == "failed"]
    assert len(failed_results) == 1
    assert failed_results[0]["claim_id"] == "stored_2"
    assert failed_results[0]["error"] == "unexpected"


@pytest.mark.asyncio
async def test_claims_processor_isolates_unified_processor_failure(stored_claims):
    """ClaimsProcessor should isolate unified processor failure to one claim."""

    class DummyProcessor:
        def __init__(self):
            self._claim = None

        async def run_async(self, claim, **_kwargs):
            self._claim = claim
            if claim.claim_id == "stored_2":
                raise RuntimeError("sub-pipeline failed")
            return {"claim_id": claim.claim_id, "status": "completed"}

    with patch(
        "app.pipelines.denied_claims_remediation.unified_claim_processor.UnifiedClaimProcessor",
        DummyProcessor,
    ):
        processor = dcr.ClaimsProcessor()
        result = await processor.run_async(
            stored_claims,
            connection_id="conn_123",
            max_concurrent=2,
        )

    assert result["processed_claims"] == 3
    assert result["successful_claims"] == 2
    assert result["failed_claims"] == 1
    failed_results = [item for item in result["results"] if item["status"] == "failed"]
    assert len(failed_results) == 1
    assert failed_results[0]["claim_id"] == "stored_2"
    assert failed_results[0]["error"] == "sub-pipeline failed"

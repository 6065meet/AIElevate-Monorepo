"""Tests for claim_processing gateway module-level utilities.

Covers:
- reset_stale_in_progress_claims(): no stale docs, resets found docs,
  partial update failure, search failure.
"""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.components.gateways.claim_processing import reset_stale_in_progress_claims

_MODULE = "app.components.gateways.claim_processing"


def _make_data_client(search_result=None, update_result=None):
    """Return a minimal mock DataServiceClient."""
    client = MagicMock()
    client.search_docs = AsyncMock(
        return_value=search_result or {"hits": {"hits": [], "total": {"value": 0}}}
    )
    client.update_document = AsyncMock(
        return_value=update_result or {"result": "updated"}
    )
    client.close = AsyncMock()
    return client


def _hit(doc_id: str, claim_id: str, org_id: str = "org_1") -> dict:
    """Build a minimal ES hit dict."""
    return {"_id": doc_id, "_source": {"claim_id": claim_id, "org_id": org_id}}


def _search_result(hits: list[dict], total: int | None = None) -> dict:
    """Build a minimal ES search response with a total count."""
    effective_total = total if total is not None else len(hits)
    return {"hits": {"hits": hits, "total": {"value": effective_total}}}


# ---------------------------------------------------------------------------
# reset_stale_in_progress_claims
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_reset_stale_no_docs_returns_zero():
    """When no in_progress docs exist, return 0 without calling update."""
    mock_client = _make_data_client(search_result=_search_result([]))

    with patch(f"{_MODULE}.DataServiceClient", return_value=mock_client):
        result = await reset_stale_in_progress_claims()

    assert result == 0
    mock_client.update_document.assert_not_awaited()


@pytest.mark.asyncio
async def test_reset_stale_resets_all_found_docs():
    """Each in_progress doc gets updated to not_started; returns count."""
    hits = [
        _hit("doc_1", "claim_a"),
        _hit("doc_2", "claim_b"),
        _hit("doc_3", "claim_c"),
    ]
    mock_client = _make_data_client(search_result=_search_result(hits))

    with patch(f"{_MODULE}.DataServiceClient", return_value=mock_client):
        result = await reset_stale_in_progress_claims()

    assert result == 3
    assert mock_client.update_document.await_count == 3

    # Every call must reset to not_started
    for call in mock_client.update_document.call_args_list:
        assert call.kwargs["document_body"] == {"status": "not_started"}
        assert call.kwargs["index"] == "claim_processing"


@pytest.mark.asyncio
async def test_reset_stale_returns_count_of_successful_updates():
    """When some updates fail, only successful resets are counted."""
    hits = [_hit("doc_1", "claim_a"), _hit("doc_2", "claim_b")]
    mock_client = _make_data_client(search_result=_search_result(hits))

    # First update succeeds, second raises
    mock_client.update_document = AsyncMock(
        side_effect=[{"result": "updated"}, RuntimeError("ES timeout")]
    )

    with patch(f"{_MODULE}.DataServiceClient", return_value=mock_client):
        result = await reset_stale_in_progress_claims()

    assert result == 1


@pytest.mark.asyncio
async def test_reset_stale_search_failure_returns_zero():
    """When the search itself raises, the function returns 0 without propagating."""
    mock_client = _make_data_client()
    mock_client.search_docs = AsyncMock(side_effect=RuntimeError("ES down"))

    with patch(f"{_MODULE}.DataServiceClient", return_value=mock_client):
        result = await reset_stale_in_progress_claims()

    assert result == 0
    mock_client.update_document.assert_not_awaited()


@pytest.mark.asyncio
async def test_reset_stale_queries_correct_index_and_status():
    """The ES query targets claim_processing index with in_progress status term."""
    mock_client = _make_data_client(search_result=_search_result([]))

    with patch(f"{_MODULE}.DataServiceClient", return_value=mock_client):
        await reset_stale_in_progress_claims()

    call_kwargs = mock_client.search_docs.call_args.kwargs
    assert call_kwargs["index"] == "claim_processing"
    query_body = call_kwargs["query_body"]
    assert query_body["query"]["term"]["status.keyword"] == "in_progress"


@pytest.mark.asyncio
async def test_reset_stale_paginates_through_all_docs():
    """When a page is full (len == page_size), a second page is fetched."""
    # Use exactly page_size (500) hits in page 1 to trigger a second fetch.
    page_1_hits = [_hit(f"doc_{i}", f"claim_{i}") for i in range(500)]
    page_2_hits = [_hit("doc_500", "claim_500")]

    mock_client = MagicMock()
    mock_client.search_docs = AsyncMock(
        side_effect=[
            _search_result(page_1_hits, total=501),
            _search_result(page_2_hits, total=501),
            _search_result([]),
        ]
    )
    mock_client.update_document = AsyncMock(return_value={"result": "updated"})
    mock_client.close = AsyncMock()

    with patch(f"{_MODULE}.DataServiceClient", return_value=mock_client):
        result = await reset_stale_in_progress_claims()

    assert result == 501
    assert mock_client.search_docs.await_count == 3
    assert mock_client.update_document.await_count == 501

    # Every search must use from=0; seen_ids (not offset) drives termination,
    # which keeps the query correct even as docs are mutated out of the result set.
    for call in mock_client.search_docs.call_args_list:
        assert call.kwargs["query_body"]["from"] == 0

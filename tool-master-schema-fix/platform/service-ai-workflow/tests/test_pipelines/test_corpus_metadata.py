"""Tests for corpus_metadata helpers."""

from datetime import UTC, datetime
from unittest.mock import AsyncMock, create_autospec

import pytest
from library_ai_data_client.data_service_client import DataServiceClient

from app.models.build_corpus import IndexingResult
from app.pipelines.build_corpus.corpus_metadata import (
    get_corpus_plan_ids,
    has_completed_corpus_build,
    resolve_stale_builds,
    write_corpus_build_complete,
    write_corpus_build_start,
)


def _make_client(**overrides) -> DataServiceClient:
    """Return a spec-correct async mock for DataServiceClient."""
    mock = create_autospec(DataServiceClient, instance=True)
    for attr, value in overrides.items():
        setattr(mock, attr, value)
    return mock


# ── get_corpus_plan_ids ───────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_get_corpus_plan_ids_returns_ids():
    """get_corpus_plan_ids should return a set of original_id values."""
    mock_client = _make_client(
        search_docs=AsyncMock(
            return_value={
                "hits": {
                    "hits": [
                        {"_source": {"original_id": "p1"}},
                        {"_source": {"original_id": "p2"}},
                    ]
                }
            }
        )
    )

    result = await get_corpus_plan_ids(mock_client)
    assert result == {"p1", "p2"}


@pytest.mark.asyncio
async def test_get_corpus_plan_ids_returns_empty_set_on_no_hits():
    """get_corpus_plan_ids should return empty set when no docs exist."""
    mock_client = _make_client(
        search_docs=AsyncMock(return_value={"hits": {"hits": []}})
    )

    result = await get_corpus_plan_ids(mock_client)
    assert result == set()


@pytest.mark.asyncio
async def test_get_corpus_plan_ids_returns_empty_set_on_exception():
    """get_corpus_plan_ids should return empty set on errors (fail-open)."""
    mock_client = _make_client(search_docs=AsyncMock(side_effect=Exception("ES down")))

    result = await get_corpus_plan_ids(mock_client)
    assert result == set()


# ── resolve_stale_builds ─────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_resolve_stale_builds_updates_in_progress_docs():
    """Any IN_PROGRESS docs should be updated to STALE."""
    mock_client = _make_client(
        search_docs=AsyncMock(
            return_value={
                "hits": {
                    "hits": [
                        {"_id": "doc-1"},
                        {"_id": "doc-2"},
                    ]
                }
            }
        ),
        update_document=AsyncMock(),
    )

    await resolve_stale_builds(mock_client)

    assert mock_client.update_document.await_count == 2
    for call in mock_client.update_document.call_args_list:
        assert call.kwargs["document_body"] == {"status": "STALE"}


@pytest.mark.asyncio
async def test_resolve_stale_builds_noop_when_no_in_progress():
    """No update calls should be made when there are no IN_PROGRESS docs."""
    mock_client = _make_client(
        search_docs=AsyncMock(return_value={"hits": {"hits": []}}),
        update_document=AsyncMock(),
    )

    await resolve_stale_builds(mock_client)

    mock_client.update_document.assert_not_awaited()


@pytest.mark.asyncio
async def test_resolve_stale_builds_swallows_exception():
    """resolve_stale_builds should swallow errors silently."""
    mock_client = _make_client(search_docs=AsyncMock(side_effect=Exception("ES down")))

    # Should not raise
    await resolve_stale_builds(mock_client)


# ── write_corpus_build_start ──────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_write_corpus_build_start_returns_doc_id():
    """write_corpus_build_start should return the doc_id from create_document."""
    mock_client = _make_client(
        create_document=AsyncMock(return_value={"doc_id": "abc123"})
    )

    doc_id = await write_corpus_build_start(mock_client, total_plans_to_process=5)

    assert doc_id == "abc123"
    mock_client.create_document.assert_awaited_once()
    call_args = mock_client.create_document.call_args
    body = call_args.args[1]
    assert body["status"] == "IN_PROGRESS"
    assert body["total_plans_to_process"] == 5
    assert "start_time" in body


@pytest.mark.asyncio
async def test_write_corpus_build_start_returns_none_on_exception():
    """write_corpus_build_start should return None and swallow exceptions."""
    mock_client = _make_client(
        create_document=AsyncMock(side_effect=Exception("ES down"))
    )

    doc_id = await write_corpus_build_start(mock_client, total_plans_to_process=3)

    assert doc_id is None


# ── write_corpus_build_complete ───────────────────────────────────────────────


@pytest.mark.asyncio
async def test_write_corpus_build_complete_updates_doc():
    """write_corpus_build_complete should update the document with final stats."""
    mock_client = _make_client(
        update_document=AsyncMock(return_value={"result": "updated"})
    )
    result = IndexingResult(indexed_count=4, failed_count=1, status="SUCCESS")
    start_time = datetime.now(UTC)

    await write_corpus_build_complete(mock_client, "doc-42", result, start_time)

    mock_client.update_document.assert_awaited_once()
    call_kwargs = mock_client.update_document.call_args.kwargs
    body = call_kwargs["document_body"]
    assert body["status"] == "COMPLETE"
    assert body["total_plans_processed"] == 4
    assert "end_time" in body
    assert body["duration_seconds"] >= 0


@pytest.mark.asyncio
async def test_write_corpus_build_complete_maps_error_status():
    """ERROR pipeline status should produce status='ERROR' in metadata."""
    mock_client = _make_client(
        update_document=AsyncMock(return_value={"result": "updated"})
    )
    result = IndexingResult(indexed_count=0, failed_count=0, status="ERROR")
    start_time = datetime.now(UTC)

    await write_corpus_build_complete(mock_client, "doc-99", result, start_time)

    body = mock_client.update_document.call_args.kwargs["document_body"]
    assert body["status"] == "ERROR"


@pytest.mark.asyncio
async def test_write_corpus_build_complete_noop_when_no_doc_id():
    """write_corpus_build_complete should no-op if doc_id is None."""
    mock_client = _make_client(update_document=AsyncMock())
    result = IndexingResult(indexed_count=2, failed_count=0, status="SUCCESS")
    start_time = datetime.now(UTC)

    await write_corpus_build_complete(mock_client, None, result, start_time)

    mock_client.update_document.assert_not_awaited()


@pytest.mark.asyncio
async def test_write_corpus_build_complete_swallows_exception():
    """write_corpus_build_complete should swallow update failures."""
    mock_client = _make_client(
        update_document=AsyncMock(side_effect=Exception("ES down"))
    )
    result = IndexingResult(indexed_count=1, failed_count=0, status="SUCCESS")
    start_time = datetime.now(UTC)

    # Should not raise
    await write_corpus_build_complete(mock_client, "doc-7", result, start_time)


# ── has_completed_corpus_build ────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_has_completed_corpus_build_returns_true_when_found():
    """Returns True when at least one COMPLETE doc exists."""
    mock_client = _make_client(
        search_docs=AsyncMock(
            return_value={"hits": {"total": {"value": 1}, "hits": [{}]}}
        )
    )

    result = await has_completed_corpus_build(mock_client)

    assert result is True
    mock_client.search_docs.assert_awaited_once()
    query = mock_client.search_docs.call_args.args[1]
    assert query["query"] == {"term": {"status": "COMPLETE"}}
    assert query["size"] == 1


@pytest.mark.asyncio
async def test_has_completed_corpus_build_returns_false_when_none_found():
    """Returns False when total is 0."""
    mock_client = _make_client(
        search_docs=AsyncMock(
            return_value={"hits": {"total": {"value": 0}, "hits": []}}
        )
    )

    result = await has_completed_corpus_build(mock_client)

    assert result is False


@pytest.mark.asyncio
async def test_has_completed_corpus_build_returns_false_on_exception():
    """Returns False (fail-safe) when ES raises."""
    mock_client = _make_client(search_docs=AsyncMock(side_effect=Exception("ES down")))

    result = await has_completed_corpus_build(mock_client)

    assert result is False


# ── edge cases ────────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_get_corpus_plan_ids_skips_hits_without_original_id():
    """Hits missing 'original_id' in _source should be silently skipped."""
    mock_client = _make_client(
        search_docs=AsyncMock(
            return_value={
                "hits": {
                    "hits": [
                        {"_source": {"original_id": "p1"}},
                        {"_source": {}},
                        {"_source": {"other_field": "x"}},
                    ]
                }
            }
        )
    )

    result = await get_corpus_plan_ids(mock_client)

    assert result == {"p1"}


@pytest.mark.asyncio
async def test_write_corpus_build_start_falls_back_to_id_key():
    """Returns _id when doc_id is absent from the create_document response."""
    mock_client = _make_client(
        create_document=AsyncMock(return_value={"_id": "fallback-id"})
    )

    doc_id = await write_corpus_build_start(mock_client, total_plans_to_process=2)

    assert doc_id == "fallback-id"

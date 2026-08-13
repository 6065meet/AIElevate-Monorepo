"""Unit tests for the data manager."""

import asyncio
from unittest.mock import AsyncMock, MagicMock

import pytest
from elasticsearch import BadRequestError, NotFoundError
from fastapi import HTTPException

from app.managers.data_manager import DataManager
from app.models.document import DocumentCreateResponse
from app.models.query import FieldSearchRequest


@pytest.fixture
def data_manager():
    """Create a DataManager with a dummy ElasticService (MagicMock)."""
    # New constructor requires an ElasticService; MagicMock is fine.
    return DataManager(elastic_service=MagicMock())


@pytest.fixture
def mock_es_service():
    """Fixture to provide a mock ElasticService."""
    return MagicMock()


# Helper function for creating mock exceptions
def mock_not_found_error():
    """Create a mock NotFoundError for testing."""
    return NotFoundError(
        message="Not found",
        meta=MagicMock(status=404),
        body={"error": {"reason": "Test reason"}},
    )


def mock_bad_request_error():
    """Create a mock BadRequestError for testing."""
    return BadRequestError(
        message="Bad request",
        meta=MagicMock(status=400),
        body={"error": {"reason": "Validation failed"}},
    )


@pytest.fixture
def allow_summarize_kwargs(data_manager, monkeypatch):
    """Let _summarize_bulk accept ignored kwargs; tests don't care about signatures."""
    orig = data_manager._summarize_bulk
    monkeypatch.setattr(
        data_manager, "_summarize_bulk", lambda response, **_: orig(response)
    )
    return data_manager


def not_found_exc(reason="Index not found"):
    """Create a mock NotFoundError for testing."""
    return NotFoundError(
        message=reason, meta=MagicMock(status=404), body={"error": {"reason": reason}}
    )


def bad_request_exc(reason="Bad request"):
    """Create a mock BadRequestError for testing."""
    return BadRequestError(
        message=reason, meta=MagicMock(status=400), body={"error": {"reason": reason}}
    )


# ---------------------- reset_claim_processing_status ----------------------


@pytest.mark.asyncio
async def test_reset_claim_processing_status_success(data_manager):
    """Test successful reset of claim processing status."""
    mock_update_result = {
        "success": True,
        "updated": 150,
        "total": 200,
        "batches": 2,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
        "attempt_count": 1,
        "attempts": [{"updated": 150, "version_conflicts": 0}],
    }

    data_manager.update_by_query = AsyncMock(return_value=mock_update_result)

    result = await data_manager.reset_claim_processing_status()

    assert result["success"] is True
    assert result["updated"] == 150
    assert result["total"] == 200
    assert result["duration_seconds"] > 0
    assert result["attempt_count"] == 1
    assert result["version_conflicts"] == 0
    assert result["timed_out"] is False
    assert result["failures"] == []

    data_manager.update_by_query.assert_awaited_once()
    call_args = data_manager.update_by_query.call_args
    assert call_args.kwargs["index"] == "claim_processing"
    assert call_args.kwargs["refresh"] is True
    assert call_args.kwargs["max_retries"] == 3
    assert call_args.kwargs["backoff_seconds"] == 1.0

    query = call_args.kwargs["query"]
    assert "script" in query
    assert "query" in query
    assert query["script"]["source"] == (
        "ctx._source.status = 'not_started'; "
        "if (ctx._source.processing_result != null) { "
        "ctx._source.processing_result.final_status = 'not_started'; "
        "}"
    )
    assert query["script"]["lang"] == "painless"

    bool_query = query["query"]["bool"]
    assert "should" in bool_query
    should_clauses = bool_query["should"]
    assert len(should_clauses) == 2
    expected_statuses = ["completed", "failed"]
    for status in expected_statuses:
        assert any(
            term_clause.get("term", {}).get("status") == status
            for term_clause in should_clauses
        )


@pytest.mark.asyncio
async def test_reset_claim_processing_status_with_custom_batch_size(data_manager):
    """Test reset_claim_processing_status with custom batch size."""
    mock_update_result = {
        "success": True,
        "updated": 100,
        "total": 100,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
        "attempt_count": 1,
        "attempts": [{"updated": 100, "version_conflicts": 0}],
    }

    data_manager.update_by_query = AsyncMock(return_value=mock_update_result)

    result = await data_manager.reset_claim_processing_status(
        batch_size=500, max_retries=5
    )

    assert result["success"] is True
    assert result["updated"] == 100

    data_manager.update_by_query.assert_awaited_once()
    call_args = data_manager.update_by_query.call_args
    assert call_args.kwargs["max_retries"] == 5


@pytest.mark.asyncio
async def test_reset_claim_processing_status_no_documents_to_update(data_manager):
    """Test reset_claim_processing_status when no documents need updating."""
    mock_update_result = {
        "success": True,
        "updated": 0,
        "total": 0,
        "batches": 0,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
        "attempt_count": 1,
        "attempts": [{"updated": 0, "version_conflicts": 0}],
    }

    data_manager.update_by_query = AsyncMock(return_value=mock_update_result)

    result = await data_manager.reset_claim_processing_status()

    assert result["success"] is True
    assert result["updated"] == 0
    assert result["total"] == 0
    data_manager.update_by_query.assert_awaited_once()


@pytest.mark.asyncio
async def test_reset_claim_processing_status_with_retries(data_manager):
    """Test reset_claim_processing_status that requires multiple attempts."""
    mock_update_result = {
        "success": True,
        "updated": 200,
        "total": 200,
        "batches": 3,
        "noops": 0,
        "version_conflicts": 5,
        "timed_out": False,
        "failures": [],
        "attempt_count": 2,
        "attempts": [
            {"updated": 150, "version_conflicts": 5},
            {"updated": 50, "version_conflicts": 0},
        ],
    }

    data_manager.update_by_query = AsyncMock(return_value=mock_update_result)

    result = await data_manager.reset_claim_processing_status()

    assert result["success"] is True
    assert result["updated"] == 200
    assert result["total"] == 200
    assert result["attempt_count"] == 2
    assert result["version_conflicts"] == 5
    data_manager.update_by_query.assert_awaited_once()


@pytest.mark.asyncio
async def test_reset_claim_processing_status_failure(data_manager):
    """Test reset_claim_processing_status when update_by_query fails."""
    data_manager.update_by_query = AsyncMock(
        side_effect=Exception("Elasticsearch connection failed")
    )

    with pytest.raises(HTTPException) as exc_info:
        await data_manager.reset_claim_processing_status()

    assert exc_info.value.status_code == 500
    assert "Failed to reset claim_processing status" in str(exc_info.value.detail)
    data_manager.update_by_query.assert_awaited_once()


@pytest.mark.asyncio
async def test_reset_claim_processing_status_with_failures(data_manager):
    """Test reset_claim_processing_status with partial failures."""
    mock_update_result = {
        "success": False,
        "updated": 80,
        "total": 100,
        "batches": 2,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": True,
        "failures": [{"error": "timeout", "message": "Request timed out"}],
        "attempt_count": 1,
        "attempts": [{"updated": 80, "version_conflicts": 0, "timed_out": True}],
    }

    data_manager.update_by_query = AsyncMock(return_value=mock_update_result)

    result = await data_manager.reset_claim_processing_status()

    assert result["success"] is False
    assert result["updated"] == 80
    assert result["total"] == 100
    assert result["timed_out"] is True
    assert len(result["failures"]) == 1
    data_manager.update_by_query.assert_awaited_once()


@pytest.mark.asyncio
async def test_reset_claim_processing_status_logging(data_manager, caplog):
    """Test that reset_claim_processing_status logs appropriate messages."""
    mock_update_result = {
        "success": True,
        "updated": 150,
        "total": 150,
        "batches": 2,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
        "attempt_count": 1,
        "attempts": [{"updated": 150, "version_conflicts": 0}],
    }

    data_manager.update_by_query = AsyncMock(return_value=mock_update_result)

    with caplog.at_level("INFO"):
        await data_manager.reset_claim_processing_status()

    assert "Starting reset_claim_processing_status" in caplog.text
    assert "reset_claim_processing_status completed successfully" in caplog.text
    assert "updated=150" in caplog.text


# ---------------------- indices ----------------------


@pytest.mark.asyncio
async def test_get_all_indices_success(data_manager, mock_es_service):
    """Test successful retrieval of all indices."""
    mock_es_service.get_all_indices = AsyncMock(return_value={"index1": {}})
    data_manager.elastic_service = mock_es_service

    result = await data_manager.get_all_indices()
    assert result == {"index1": {}}
    mock_es_service.get_all_indices.assert_awaited_once()


@pytest.mark.asyncio
async def test_get_all_indices_error(data_manager, mock_es_service):
    """Test error handling when retrieving all indices."""
    mock_es_service.get_all_indices = AsyncMock(
        side_effect=Exception("Connection error")
    )
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.get_all_indices()
    assert exc.value.status_code == 500
    assert "Failed to fetch indices" in str(exc.value.detail)


# ---------------------- docs list ----------------------


@pytest.mark.asyncio
async def test_get_all_docs_success(data_manager, mock_es_service):
    """Test successful retrieval of all documents."""
    mock_response = [{"doc_id": "1", "file_name": "test.txt"}]
    mock_es_service.get_all_docs = AsyncMock(return_value=mock_response)
    data_manager.elastic_service = mock_es_service

    result = await data_manager.get_all_docs("test_index")
    assert result == mock_response
    mock_es_service.get_all_docs.assert_awaited_once_with("test_index", 10)


@pytest.mark.asyncio
async def test_get_all_docs_not_found(data_manager, mock_es_service):
    """Test not found error when retrieving documents."""
    mock_es_service.get_all_docs = AsyncMock(side_effect=mock_not_found_error())
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.get_all_docs("missing_index")
    assert exc.value.status_code == 404


@pytest.mark.asyncio
async def test_get_all_docs_with_custom_size(data_manager, mock_es_service):
    """Test retrieval of documents with custom size."""
    test_index = "test_index"
    custom_size = 50
    expected_docs = [{"doc_id": "1", "file_name": "test.txt"}]

    mock_es_service.get_all_docs = AsyncMock(return_value=expected_docs)
    data_manager.elastic_service = mock_es_service

    result = await data_manager.get_all_docs(test_index, custom_size)

    assert result == expected_docs
    mock_es_service.get_all_docs.assert_awaited_once_with(test_index, custom_size)


# ---------------------- create ----------------------


@pytest.mark.asyncio
async def test_create_document_success(data_manager, mock_es_service):
    """Test successful document creation."""
    mock_response = {
        "_id": "doc123",
        "_index": "test_index",
        "_version": 1,
        "result": "created",
    }
    mock_es_service.create_document = AsyncMock(return_value=mock_response)
    data_manager.elastic_service = mock_es_service

    result = await data_manager.create_document("test_index", {"key": "value"})
    assert isinstance(result, DocumentCreateResponse)
    assert result.doc_id == "doc123"
    mock_es_service.create_document.assert_awaited_once_with(
        "test_index", {"key": "value"}, True
    )


@pytest.mark.asyncio
async def test_create_document_empty_body(data_manager):
    """Test error when creating document with empty body."""
    with pytest.raises(HTTPException) as exc:
        await data_manager.create_document("test_index", {})
    assert exc.value.status_code == 400
    assert "Document body is required" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_create_document_bad_request(data_manager, mock_es_service):
    """Test bad request error when creating document."""
    mock_es_service.create_document = AsyncMock(side_effect=mock_bad_request_error())
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.create_document("test_index", {"invalid": "data"})
    assert exc.value.status_code == 400
    assert "Validation" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_create_document_not_found(data_manager, mock_es_service):
    """Test index not found error and index creation on document creation."""
    mock_es_service.create_document = AsyncMock(
        side_effect=[
            mock_not_found_error(),  # first call
            {
                "_id": "test_id",
                "_index": "missing_index",
                "_version": 1,
                "result": "created",
            },
        ]
    )
    mock_es_service.create_index = AsyncMock(return_value={"acknowledged": True})
    data_manager.elastic_service = mock_es_service

    result = await data_manager.create_document("missing_index", {"valid": "data"})

    assert mock_es_service.create_index.await_count == 1
    args, kwargs = mock_es_service.create_index.call_args
    called_index = kwargs.get("index", args[0] if args else None)
    assert called_index == "missing_index"

    assert mock_es_service.create_document.await_count == 2
    assert result.doc_id == "test_id"
    assert result.index == "missing_index"


@pytest.mark.asyncio
async def test_create_document_retry_limit_exceeded(data_manager, mock_es_service):
    """Test retry limit exceeded when index stays missing."""
    mock_es_service.create_document = AsyncMock(side_effect=mock_not_found_error())
    mock_es_service.create_index = AsyncMock(return_value={"acknowledged": True})
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.create_document("missing_index", {"valid": "data"})

    assert exc.value.status_code == 500
    assert "Failed to create document after" in str(exc.value.detail)
    assert mock_es_service.create_index.await_count == 3
    assert mock_es_service.create_document.await_count == 4


@pytest.mark.asyncio
async def test_create_document_generic_error(data_manager, mock_es_service):
    """Test generic error when creating document."""
    mock_es_service.create_document = AsyncMock(side_effect=Exception("DB failure"))
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.create_document("test_index", {"valid": "data"})
    assert exc.value.status_code == 500
    assert "Create document failed" in str(exc.value.detail)


# ---------------------- doc properties ----------------------


@pytest.mark.asyncio
async def test_get_doc_properties_success(data_manager, mock_es_service):
    """Test successful retrieval of document properties."""
    mock_properties = {"title": "Test Doc"}
    mock_es_service.get_doc_properties = AsyncMock(return_value=mock_properties)
    data_manager.elastic_service = mock_es_service

    result = await data_manager.get_doc_properties("test_index", "doc123")
    assert result == mock_properties
    mock_es_service.get_doc_properties.assert_awaited_once_with("test_index", "doc123")


@pytest.mark.asyncio
async def test_get_doc_properties_not_found(data_manager, mock_es_service):
    """Test not found error when retrieving document properties."""
    mock_es_service.get_doc_properties = AsyncMock(side_effect=mock_not_found_error())
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.get_doc_properties("test_index", "missing_doc")
    assert exc.value.status_code == 404


# ---------------------- update ----------------------


@pytest.mark.asyncio
async def test_update_document_success(data_manager, mock_es_service):
    """Test successful document update."""
    mock_es_service.update_document = AsyncMock()
    data_manager.elastic_service = mock_es_service

    await data_manager.update_document("test_index", "doc123", {"key": "new_value"})
    mock_es_service.update_document.assert_awaited_once_with(
        "test_index", "doc123", {"key": "new_value"}, True
    )


@pytest.mark.asyncio
async def test_update_document_empty_data(data_manager):
    """Test error when updating document with empty data."""
    with pytest.raises(HTTPException) as exc:
        await data_manager.update_document("test_index", "doc123", {})
    assert exc.value.status_code == 400
    assert "Update data is required" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_update_document_not_found(data_manager, mock_es_service):
    """Test not found error when updating document."""
    mock_es_service.update_document = AsyncMock(
        side_effect=NotFoundError(
            message="Not found", meta=MagicMock(status=404), body={}
        )
    )
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.update_document(
            "test_index", "missing_doc", {"key": "value"}
        )
    assert exc.value.status_code == 404
    assert "missing_doc" in str(exc.value.detail)
    assert "not found" in str(exc.value.detail).lower()


@pytest.mark.asyncio
async def test_update_document_bad_request(data_manager, mock_es_service):
    """Test bad request error when updating document."""
    mock_es_service.update_document = AsyncMock(
        side_effect=BadRequestError(
            message="Invalid data", meta=MagicMock(status=400), body={}
        )
    )
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.update_document("test_index", "doc123", {"invalid": "data"})
    assert exc.value.status_code == 400


@pytest.mark.asyncio
async def test_update_document_generic_error(data_manager, mock_es_service):
    """Test generic error when updating document."""
    mock_es_service.update_document = AsyncMock(side_effect=Exception("DB failure"))
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.update_document("test_index", "doc123", {"valid": "data"})
    assert exc.value.status_code == 500
    assert "Update failed" in str(exc.value.detail)


# ---------------------- delete ----------------------


@pytest.mark.asyncio
async def test_delete_document_success(data_manager, mock_es_service):
    """Test successful document deletion."""
    mock_es_service.delete_document = AsyncMock()
    data_manager.elastic_service = mock_es_service

    await data_manager.delete_document("test_index", "doc123")
    mock_es_service.delete_document.assert_awaited_once_with(
        "test_index", "doc123", True
    )


@pytest.mark.asyncio
async def test_delete_document_not_found(data_manager, mock_es_service):
    """Test not found error when deleting document."""
    mock_es_service.delete_document = AsyncMock(
        side_effect=NotFoundError(
            message="Not found", meta=MagicMock(status=404), body={}
        )
    )
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.delete_document("test_index", "missing_doc")
    assert exc.value.status_code == 404
    assert "missing_doc" in str(exc.value.detail)
    assert "not found" in str(exc.value.detail).lower()


@pytest.mark.asyncio
async def test_delete_document_bad_request(data_manager, mock_es_service):
    """Test bad request error when deleting document."""
    mock_es_service.delete_document = AsyncMock(
        side_effect=BadRequestError(
            message="Invalid request", meta=MagicMock(status=400), body={}
        )
    )
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.delete_document("test_index", "doc123")
    assert exc.value.status_code == 400


@pytest.mark.asyncio
async def test_delete_document_generic_error(data_manager, mock_es_service):
    """Test generic error when deleting document."""
    mock_es_service.delete_document = AsyncMock(side_effect=Exception("DB failure"))
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.delete_document("test_index", "doc123")
    assert exc.value.status_code == 500
    assert "Delete failed" in str(exc.value.detail)


# ---------------------- raw search ----------------------


@pytest.mark.asyncio
async def test_raw_search_success(data_manager, mock_es_service):
    """Test successful raw search."""
    mock_query = {"query": {"match_all": {}}}
    mock_result = {"hits": {"total": {"value": 1, "relation": "eq"}, "hits": []}}

    mock_es_service.raw_search = AsyncMock(return_value=mock_result)
    data_manager.elastic_service = mock_es_service

    result = await data_manager.raw_search("test-index", mock_query)
    assert result == mock_result
    mock_es_service.raw_search.assert_awaited_once_with("test-index", mock_query)


@pytest.mark.asyncio
async def test_raw_search_errors(data_manager, mock_es_service):
    """Test error handling for raw search."""
    for side_effect, code, substr in [
        (not_found_exc("Index not found"), 404, "Index 'idx' not found"),
        (bad_request_exc("Bad request"), 400, "Bad request"),
        (Exception("Unexpected failure"), 500, "Search failed"),
    ]:
        mock_es_service.raw_search = AsyncMock(side_effect=side_effect)
        data_manager.elastic_service = mock_es_service
        with pytest.raises(HTTPException) as exc:
            await data_manager.raw_search("idx", {"query": {"match_all": {}}})
        assert exc.value.status_code == code
        assert substr in str(exc.value.detail)


# ---------------------- bulk ----------------------


@pytest.mark.asyncio
async def test_bulk_update_propagate_not_found(data_manager, mock_es_service):
    """Test not found error propagation in bulk update."""
    mock_es_service.bulk = AsyncMock(
        side_effect=NotFoundError(
            message="Index missing",
            meta=MagicMock(status=404),
            body={"error": {"reason": "Index missing"}},
        )
    )
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.bulk_update_documents(
            "missing_index", [{"doc_id": "doc1", "body": {}}]
        )
    assert exc.value.status_code == 404


@pytest.mark.asyncio
async def test_bulk_update_propagate_bad_request(data_manager, mock_es_service):
    """Test bad request error propagation in bulk update."""
    mock_es_service.bulk = AsyncMock(
        side_effect=BadRequestError(
            message="Invalid document",
            meta=MagicMock(status=400),
            body={"error": {"reason": "Invalid document"}},
        )
    )
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.bulk_update_documents(
            "test_index", [{"doc_id": "doc1", "body": {}}]
        )
    assert exc.value.status_code == 400
    assert "Invalid document" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_bulk_update_generic_error(data_manager, mock_es_service):
    """Test generic error propagation in bulk update."""
    mock_es_service.bulk = AsyncMock(side_effect=Exception("Connection failed"))
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.bulk_update_documents(
            "test_index", [{"doc_id": "doc1", "body": {}}]
        )
    assert exc.value.status_code == 500
    assert "Bulk update failed" in str(exc.value.detail)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "op, items, es_items, expected",
    [
        (
            "update",
            [{"doc_id": "d1", "body": {}}, {"doc_id": "d2", "body": {}}],
            [
                {"update": {"_id": "d1", "result": "updated"}},
                {"update": {"_id": "d2", "result": "updated"}},
            ],
            {
                "success": 2,
                "created": 0,
                "updated": 2,
                "deleted": 0,
                "failed": 0,
                "errors": [],
            },
        ),
        (
            "delete",
            ["d1", "d2"],
            [
                {"delete": {"_id": "d1", "result": "deleted"}},
                {"delete": {"_id": "d2", "result": "deleted"}},
            ],
            {
                "success": 2,
                "created": 0,
                "updated": 0,
                "deleted": 2,
                "failed": 0,
                "errors": [],
            },
        ),
        (
            "create",
            [{"body": {"t": 1}}, {"body": {"t": 2}}],
            [
                {"index": {"_id": "1", "result": "created"}},
                {"index": {"_id": "2", "result": "created"}},
            ],
            {
                "success": 2,
                "created": 2,
                "updated": 0,
                "deleted": 0,
                "failed": 0,
                "errors": [],
            },
        ),
    ],
)
async def test_bulk_any_success(
    data_manager, mock_es_service, allow_summarize_kwargs, op, items, es_items, expected
):
    """Test successful bulk operations for update, delete, and create."""
    mock_es_service.bulk = AsyncMock(return_value={"items": es_items})
    data_manager.elastic_service = mock_es_service

    if op == "update":
        result = await data_manager.bulk_update_documents("idx", items)
    elif op == "delete":
        result = await data_manager.bulk_delete_documents("idx", items)
    else:
        result = await data_manager.bulk_create_documents("idx", items)

    assert result == expected
    mock_es_service.bulk.assert_awaited_once()


@pytest.mark.asyncio
async def test_bulk_update_documents_respects_upsert_flag(
    data_manager, mock_es_service
):
    """bulk_update_documents should pass correct actions to elastic_service.bulk.

    Specifically, the emitted bulk actions should differ when `upsert` is
    False (no `doc_as_upsert`) vs True.
    """
    # Case: upsert=False -> no doc_as_upsert
    mock_es_service.bulk = AsyncMock(
        return_value={"items": [{"update": {"_id": "d1", "result": "updated"}}]}
    )
    data_manager.elastic_service = mock_es_service

    items = [{"doc_id": "d1", "body": {"a": 1}}]
    await data_manager.bulk_update_documents("idx", items, upsert=False)
    mock_es_service.bulk.assert_awaited_once()
    actions = mock_es_service.bulk.call_args.args[0]
    assert actions == [
        {"update": {"_id": "d1", "_index": "idx"}},
        {"doc": {"a": 1}},
    ]


@pytest.mark.asyncio
async def test_bulk_create_documents_uses_index_actions(data_manager, mock_es_service):
    """bulk_create_documents should emit index/create actions to bulk API."""
    mock_es_service.bulk = AsyncMock(
        return_value={"items": [{"index": {"_id": "1", "result": "created"}}]}
    )
    data_manager.elastic_service = mock_es_service

    items = [{"body": {"x": 1}}]
    await data_manager.bulk_create_documents("idx", items)
    mock_es_service.bulk.assert_awaited_once()
    actions = mock_es_service.bulk.call_args.args[0]
    assert actions == [
        {"create": {"_index": "idx"}},
        {"x": 1},
    ]


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "op, items, side_effect, code, substr",
    [
        (
            "update",
            [{"doc_id": "d1", "body": {}}],
            not_found_exc("Index missing"),
            404,
            None,
        ),
        (
            "update",
            [{"doc_id": "d1", "body": {}}],
            bad_request_exc("Invalid document"),
            400,
            "Invalid document",
        ),
        (
            "update",
            [{"doc_id": "d1", "body": {}}],
            Exception("Connection failed"),
            500,
            "Bulk update failed",
        ),
        ("delete", ["d1"], not_found_exc("Index not found"), 404, None),
        (
            "delete",
            ["d1"],
            bad_request_exc("Invalid document IDs"),
            400,
            "Invalid document IDs",
        ),
        ("delete", ["d1"], Exception("Unexpected error"), 500, "Bulk delete failed"),
        ("create", [{"body": {"t": 1}}], not_found_exc("Index not found"), 404, None),
        (
            "create",
            [{"body": {"invalid": "field"}}],
            bad_request_exc("Invalid document structure"),
            400,
            "Invalid document structure",
        ),
        (
            "create",
            [{"body": {"t": 1}}],
            Exception("Unexpected failure"),
            500,
            "Bulk create failed",
        ),
    ],
)
async def test_bulk_any_errors(
    data_manager, mock_es_service, op, items, side_effect, code, substr
):
    """Test error handling for bulk operations."""
    mock_es_service.bulk = AsyncMock(side_effect=side_effect)
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        if op == "update":
            await data_manager.bulk_update_documents("idx", items)
        elif op == "delete":
            await data_manager.bulk_delete_documents("idx", items)
        else:
            await data_manager.bulk_create_documents("idx", items)

    assert exc.value.status_code == code
    if substr:
        assert substr in str(exc.value.detail)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "op, items, msg",
    [
        ("update", [], "Documents list is empty"),
        ("create", [], "Documents list is empty"),
        ("delete", [], "Document Ids list is empty"),
    ],
)
async def test_bulk_any_empty_validation(data_manager, op, items, msg):
    """Test validation for empty bulk operation lists."""
    with pytest.raises(HTTPException) as exc:
        if op == "update":
            await data_manager.bulk_update_documents("idx", items)
        elif op == "create":
            await data_manager.bulk_create_documents("idx", items)
        else:
            await data_manager.bulk_delete_documents("idx", items)
    assert exc.value.status_code == 400
    assert msg in str(exc.value.detail)


# ---------------------- mapping ----------------------


@pytest.mark.asyncio
async def test_get_index_mapping_success(data_manager):
    """Test successful retrieval of index mapping."""
    mapping = {"mappings": {"properties": {"title": {"type": "keyword"}}}}
    data_manager.elastic_service.get_mapping = AsyncMock(return_value=mapping)
    result = await data_manager.get_index_mapping("test-index")
    assert result == mapping
    data_manager.elastic_service.get_mapping.assert_awaited_once_with("test-index")


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "side_effect",
    [NotFoundError(message="missing", meta=None, body={}), Exception("boom")],
)
async def test_get_index_mapping_errors(data_manager, side_effect):
    """Test error handling for index mapping retrieval."""
    data_manager.elastic_service.get_mapping = AsyncMock(side_effect=side_effect)
    with pytest.raises(Exception):  # noqa: B017
        await data_manager.get_index_mapping("idx")


# ---------------------- error mapping for generic ops ----------------------


@pytest.mark.asyncio
async def test_get_all_docs_generic_error_maps_500(data_manager, mock_es_service):
    """Test generic error mapping to 500 for get_all_docs."""
    mock_es_service.get_all_docs = AsyncMock(side_effect=Exception("boom"))
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.get_all_docs("idx")
    assert exc.value.status_code == 500
    assert "Failed to fetch documents" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_get_doc_properties_generic_error_maps_500(data_manager, mock_es_service):
    """Test generic error mapping to 500 for get_doc_properties."""
    mock_es_service.get_doc_properties = AsyncMock(side_effect=Exception("db explode"))
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.get_doc_properties("idx", "doc")
    assert exc.value.status_code == 500
    assert "Failed to fetch document" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_create_document_index_creation_failure_maps_500(
    data_manager, mock_es_service
):
    """Test error mapping to 500 when index creation fails during document creation."""
    mock_es_service.create_document = AsyncMock(
        side_effect=NotFoundError(
            message="missing", meta=MagicMock(status=404), body={}
        )
    )
    mock_es_service.create_index = AsyncMock(side_effect=Exception("boom"))
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.create_document("missing_index", {"a": 1})

    assert exc.value.status_code == 500
    assert "Failed to create index 'missing_index'" in str(exc.value.detail)

    assert mock_es_service.create_index.await_count == 1
    args, kwargs = mock_es_service.create_index.call_args
    called_index = kwargs.get("index", args[0] if args else None)
    assert called_index == "missing_index"


# ---------------------- query construction helpers ----------------------


def test_build_leaf_query_term_includes_case_insensitive(data_manager):
    """Test term query includes case_insensitive flag."""
    req = FieldSearchRequest(path="title.keyword", operator="term", value="X")
    leaf = data_manager._build_leaf_query(req)
    assert leaf == {"term": {"title.keyword": {"value": "X", "case_insensitive": True}}}


def test_build_leaf_query_terms_requires_list(data_manager):
    """Test terms query requires value to be a list."""
    req = FieldSearchRequest(path="tags", operator="terms", value=["a", "b"])
    assert data_manager._build_leaf_query(req) == {"terms": {"tags": ["a", "b"]}}
    with pytest.raises(ValueError):
        data_manager._build_leaf_query(
            FieldSearchRequest(path="tags", operator="terms", value="not-a-list")
        )


def test_build_leaf_query_match_with_fuzziness(data_manager):
    """Test match query includes fuzziness."""
    req = FieldSearchRequest(
        path="title", operator="match", value="abc", fuzziness="AUTO"
    )
    leaf = data_manager._build_leaf_query(req)
    assert leaf == {
        "match": {
            "title": {"query": "abc", "fuzziness": "AUTO", "fuzzy_transpositions": True}
        }
    }


def test_wrap_nested_if_needed_behaviour(data_manager):
    """Test wrapping query in nested if needed."""
    leaf = {"term": {"a": {"value": 1, "case_insensitive": True}}}
    assert data_manager._wrap_nested_if_needed(leaf, None) == leaf
    wrapped = data_manager._wrap_nested_if_needed(leaf, "encounters")
    assert wrapped == {"nested": {"path": "encounters", "query": leaf}}


@pytest.mark.asyncio
async def test_infer_nested_path_none_when_no_nested_ancestor(
    data_manager, monkeypatch
):
    """Test inferring nested path returns None when no nested ancestor."""
    mapping = {
        "mappings": {
            "properties": {
                "title": {"type": "text", "fields": {"keyword": {"type": "keyword"}}}
            }
        }
    }
    monkeypatch.setattr(
        data_manager, "get_index_mapping", AsyncMock(return_value=mapping)
    )
    nested = await data_manager._infer_nested_path("idx", "title.keyword")
    assert nested is None


@pytest.mark.asyncio
async def test_infer_nested_path_detects_top_nested_and_handles_multifields(
    data_manager, monkeypatch
):
    """Test inferring nested path detects top-level nested and handles multifields."""
    mapping = {
        "mappings": {
            "properties": {
                "encounters": {
                    "type": "nested",
                    "properties": {
                        "codes": {
                            "properties": {
                                "type": {
                                    "type": "text",
                                    "fields": {"keyword": {"type": "keyword"}},
                                }
                            }
                        }
                    },
                }
            }
        }
    }
    monkeypatch.setattr(
        data_manager, "get_index_mapping", AsyncMock(return_value=mapping)
    )
    nested = await data_manager._infer_nested_path(
        "idx", "encounters.codes.type.keyword"
    )
    assert nested == "encounters"


@pytest.mark.asyncio
async def test_search_field_builds_body_and_calls_raw_search_non_nested(
    data_manager, monkeypatch
):
    """Test search_field builds query and calls raw_search for non-nested fields."""
    monkeypatch.setattr(
        data_manager, "_infer_nested_path", AsyncMock(return_value=None)
    )
    data_manager.raw_search = AsyncMock(
        return_value={"hits": {"total": {"value": 0, "relation": "eq"}, "hits": []}}
    )

    req = FieldSearchRequest(
        path="title.keyword", operator="term", value="Example", size=5, **{"from": 2}
    )
    result = await data_manager.search_field("idx", req)

    expected_query = {
        "term": {"title.keyword": {"value": "Example", "case_insensitive": True}}
    }
    data_manager.raw_search.assert_awaited_once_with(
        "idx", {"query": expected_query, "size": 5, "from": 2}
    )
    assert "hits" in result


@pytest.mark.asyncio
async def test_search_field_wraps_nested_when_detected(data_manager, monkeypatch):
    """Test search_field wraps query in nested when nested path detected."""
    monkeypatch.setattr(
        data_manager, "_infer_nested_path", AsyncMock(return_value="encounters")
    )
    data_manager.raw_search = AsyncMock(
        return_value={"hits": {"total": {"value": 1, "relation": "eq"}, "hits": []}}
    )

    req = FieldSearchRequest(
        path="encounters.codes.type.keyword", operator="term", value="OBS", size=10
    )
    await data_manager.search_field("idx", req)

    expected_leaf = {
        "term": {
            "encounters.codes.type.keyword": {"value": "OBS", "case_insensitive": True}
        }
    }
    expected_query = {"nested": {"path": "encounters", "query": expected_leaf}}
    data_manager.raw_search.assert_awaited_once_with(
        "idx", {"query": expected_query, "size": 10, "from": 0}
    )


@pytest.mark.asyncio
async def test_search_field_propagates_http_exception_from_raw_search(
    data_manager, monkeypatch
):
    """Test search_field propagates HTTPException from raw_search."""
    monkeypatch.setattr(
        data_manager, "_infer_nested_path", AsyncMock(return_value=None)
    )
    data_manager.raw_search = AsyncMock(
        side_effect=HTTPException(status_code=400, detail="Bad query")
    )

    req = FieldSearchRequest(path="title", operator="match", value="abc")
    with pytest.raises(HTTPException) as exc:
        await data_manager.search_field("idx", req)
    assert exc.value.status_code == 400
    assert "Bad query" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_search_field_unexpected_error_bubbles(data_manager, monkeypatch):
    """Test search_field bubbles unexpected errors."""
    monkeypatch.setattr(
        data_manager,
        "_infer_nested_path",
        AsyncMock(side_effect=Exception("mapping failed")),
    )
    req = FieldSearchRequest(path="title", operator="term", value="x")
    with pytest.raises(Exception) as exc:
        await data_manager.search_field("idx", req)
    assert "mapping failed" in str(exc.value)


# ---------------------- delete-by-query aggregation ----------------------


@pytest.mark.asyncio
@pytest.mark.parametrize("refresh", [True, False])
async def test_delete_by_query_success_refresh_param(
    data_manager, mock_es_service, refresh
):
    """Test successful delete_by_query with refresh param."""
    summary = {
        "success": True,
        "deleted": 2,
        "total": 2,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_es_service.delete_by_query = AsyncMock(return_value=summary)
    data_manager.elastic_service = mock_es_service

    q = {"query": {"match_all": {}}}
    result = await data_manager.delete_by_query("idx", q, refresh=refresh)

    assert result["deleted"] == 2
    assert result["attempt_count"] == 1
    assert len(result["attempts"]) == 1
    data_manager.elastic_service.delete_by_query.assert_awaited_once_with(
        index="idx", query=q, refresh=refresh
    )


@pytest.mark.asyncio
async def test_delete_by_query_empty_query_raises_400(data_manager):
    """Test error when delete_by_query called with empty query."""
    with pytest.raises(HTTPException) as exc:
        await data_manager.delete_by_query("test_index", {})
    assert exc.value.status_code == 400
    assert "Query body is required" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_delete_by_query_not_found_raises_404(data_manager, mock_es_service):
    """Test not found error when delete_by_query called."""
    mock_es_service.delete_by_query = AsyncMock(side_effect=mock_not_found_error())
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.delete_by_query(
            "missing_index", {"query": {"match_all": {}}}
        )
    assert exc.value.status_code == 404
    assert "Index not found" in str(exc.value.detail)
    mock_es_service.delete_by_query.assert_awaited_once()


@pytest.mark.asyncio
async def test_delete_by_query_bad_request_raises_400(data_manager, mock_es_service):
    """Test bad request error when delete_by_query called."""
    mock_es_service.delete_by_query = AsyncMock(side_effect=mock_bad_request_error())
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.delete_by_query("test_index", {"query": {"match_all": {}}})
    assert exc.value.status_code == 400
    assert "Validation failed" in str(exc.value.detail)
    mock_es_service.delete_by_query.assert_awaited_once()


@pytest.mark.asyncio
async def test_delete_by_query_unexpected_error_raises_500(
    data_manager, mock_es_service
):
    """Test unexpected error handling for delete_by_query."""
    mock_es_service.delete_by_query = AsyncMock(side_effect=Exception("boom"))
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.delete_by_query("test_index", {"query": {"match_all": {}}})
    assert exc.value.status_code == 500
    assert "boom" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_delete_by_query_retries_on_conflicts_then_succeeds(
    data_manager, mock_es_service, monkeypatch
):
    """Test delete_by_query retries on version conflicts then succeeds."""

    async def _no_sleep(*args, **kwargs):
        return None

    monkeypatch.setattr(asyncio, "sleep", _no_sleep)

    attempt1 = {
        "success": True,
        "deleted": 7,
        "total": 10,
        "batches": 2,
        "noops": 0,
        "version_conflicts": 3,
        "timed_out": False,
        "failures": [],
    }
    attempt2 = {
        "success": True,
        "deleted": 3,
        "total": 3,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_es_service.delete_by_query = AsyncMock(side_effect=[attempt1, attempt2])
    data_manager.elastic_service = mock_es_service

    result = await data_manager.delete_by_query("test_index", {"query": {"foo": "bar"}})

    assert result["attempt_count"] == 2
    assert result["deleted"] == 10
    assert result["total"] == 10
    assert result["batches"] == 3
    assert result["version_conflicts"] == 3
    assert result["timed_out"] is False
    assert result["success"] is True
    assert len(result["attempts"]) == 2
    assert mock_es_service.delete_by_query.await_count == 2


@pytest.mark.asyncio
async def test_delete_by_query_retries_on_timeout(
    data_manager, mock_es_service, monkeypatch
):
    """Test delete_by_query retries on timeout."""

    async def _no_sleep(*args, **kwargs):
        return None

    monkeypatch.setattr(asyncio, "sleep", _no_sleep)

    attempt1 = {
        "success": False,
        "deleted": 2,
        "total": 4,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": True,
        "failures": [],
    }
    attempt2 = {
        "success": True,
        "deleted": 2,
        "total": 2,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_es_service.delete_by_query = AsyncMock(side_effect=[attempt1, attempt2])
    data_manager.elastic_service = mock_es_service

    result = await data_manager.delete_by_query("test_index", {"query": {"baz": "qux"}})
    assert result["attempt_count"] == 2
    assert result["deleted"] == 4
    assert result["total"] == 4
    assert result["timed_out"] is True
    assert result["success"] is False
    assert mock_es_service.delete_by_query.await_count == 2


@pytest.mark.asyncio
async def test_delete_by_query_unexpected_error_retries_then_raises_500(
    data_manager, mock_es_service, monkeypatch
):
    """Test delete_by_query retries on unexpected error then raises 500."""

    async def _no_sleep(*args, **kwargs):
        return None

    monkeypatch.setattr(asyncio, "sleep", _no_sleep)

    async def _boom(*args, **kwargs):
        raise Exception("boom")

    mock_es_service.delete_by_query = AsyncMock(side_effect=_boom)
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.delete_by_query("test_index", {"query": {"match_all": {}}})
    assert exc.value.status_code == 500
    assert "boom" in str(exc.value.detail)
    assert mock_es_service.delete_by_query.await_count == 3


@pytest.mark.asyncio
async def test_delete_by_query_aggregates_failures(
    data_manager, mock_es_service, monkeypatch
):
    """Test delete_by_query aggregates failures across attempts."""

    async def _no_sleep(*args, **kwargs):
        return None

    monkeypatch.setattr(asyncio, "sleep", _no_sleep)

    failure_item = {
        "index": "test_index",
        "shard": 0,
        "status": 409,
        "type": "version_conflict_engine_exception",
        "reason": "document already updated",
    }
    attempt1 = {
        "success": False,
        "deleted": 0,
        "total": 3,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 3,
        "timed_out": False,
        "failures": [failure_item],
    }
    attempt2 = {
        "success": True,
        "deleted": 2,
        "total": 2,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }

    mock_es_service.delete_by_query = AsyncMock(side_effect=[attempt1, attempt2])
    data_manager.elastic_service = mock_es_service

    result = await data_manager.delete_by_query("test_index", {"query": {"x": "y"}})
    assert result["attempt_count"] == 2
    assert result["deleted"] == 2
    assert result["total"] == 3
    assert result["version_conflicts"] == 3
    assert result["failures"] == [failure_item]
    assert mock_es_service.delete_by_query.await_count == 2


# ---------------------- update-by-query ----------------------


@pytest.mark.asyncio
async def test_update_by_query_success(data_manager, mock_es_service):
    """Test successful update_by_query."""
    summary = {
        "success": True,
        "updated": 5,
        "total": 5,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_es_service.update_by_query = AsyncMock(return_value=summary)
    data_manager.elastic_service = mock_es_service

    q = {"query": {"term": {"status": "pending"}}}
    result = await data_manager.update_by_query("idx", q)

    assert result["updated"] == 5
    assert result["attempt_count"] == 1
    assert len(result["attempts"]) == 1
    data_manager.elastic_service.update_by_query.assert_awaited_once_with(
        index="idx", query=q, refresh=True
    )


@pytest.mark.asyncio
async def test_update_by_query_empty_query_raises_400(data_manager):
    """Test error when update_by_query called with empty query."""
    with pytest.raises(HTTPException) as exc:
        await data_manager.update_by_query("test_index", {})
    assert exc.value.status_code == 400
    assert "Query body is required" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_update_by_query_not_found_raises_404(data_manager, mock_es_service):
    """Test not found error when update_by_query called."""
    mock_es_service.update_by_query = AsyncMock(side_effect=mock_not_found_error())
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.update_by_query(
            "missing_index", {"query": {"match_all": {}}}
        )
    assert exc.value.status_code == 404
    assert "Index not found" in str(exc.value.detail)
    mock_es_service.update_by_query.assert_awaited_once()


@pytest.mark.asyncio
async def test_update_by_query_bad_request_raises_400(data_manager, mock_es_service):
    """Test bad request error when update_by_query called."""
    mock_es_service.update_by_query = AsyncMock(side_effect=mock_bad_request_error())
    data_manager.elastic_service = mock_es_service

    with pytest.raises(HTTPException) as exc:
        await data_manager.update_by_query("test_index", {"query": {"match_all": {}}})
    assert exc.value.status_code == 400
    assert "Validation failed" in str(exc.value.detail)
    mock_es_service.update_by_query.assert_awaited_once()


# ---------------------- bulk helpers ----------------------


def test_build_bulk_actions_update_includes_doc_as_upsert_when_true(data_manager):
    """Test bulk actions for update include doc_as_upsert when True."""
    actions = data_manager._build_bulk_actions(
        op="update",
        index="idx",
        items=[{"doc_id": "d1", "body": {"a": 1}}],
        upsert=True,
    )
    assert actions == [
        {"update": {"_id": "d1", "_index": "idx"}},
        {"doc": {"a": 1}, "doc_as_upsert": True},
    ]


def test_build_bulk_actions_update_omits_doc_as_upsert_when_false(data_manager):
    """Test bulk actions for update omit doc_as_upsert when False."""
    actions = data_manager._build_bulk_actions(
        op="update",
        index="idx",
        items=[{"doc_id": "d2", "body": {"b": 2}}],
        upsert=False,
    )
    assert actions == [
        {"update": {"_id": "d2", "_index": "idx"}},
        {"doc": {"b": 2}},
    ]


def test_build_bulk_actions_create_and_delete_shapes(data_manager):
    """Test bulk actions for create and delete shapes."""
    create_actions = data_manager._build_bulk_actions(
        op="create",
        index="idx",
        items=[{"body": {"x": 1}}, {"body": {"y": 2}}],
    )
    assert create_actions == [
        {"create": {"_index": "idx"}},
        {"x": 1},
        {"create": {"_index": "idx"}},
        {"y": 2},
    ]

    delete_actions = data_manager._build_bulk_actions(
        op="delete", index="idx", items=["a", "b"]
    )
    assert delete_actions == [
        {"delete": {"_id": "a", "_index": "idx"}},
        {"delete": {"_id": "b", "_index": "idx"}},
    ]


def test_build_bulk_actions_create_includes_id_when_doc_id_provided(data_manager):
    """Create actions should include provided doc IDs when present."""
    items = [{"doc_id": "1", "body": {"x": 1}}, {"doc_id": "2", "body": {"y": 2}}]
    actions = data_manager._build_bulk_actions(op="create", index="idx", items=items)
    assert actions == [
        {"create": {"_index": "idx", "_id": "1"}},
        {"x": 1},
        {"create": {"_index": "idx", "_id": "2"}},
        {"y": 2},
    ]


def test_build_bulk_actions_unsupported_op_raises(data_manager):
    """Test unsupported bulk operation raises error."""
    with pytest.raises(ValueError) as exc:
        data_manager._build_bulk_actions(op="upsert", index="idx", items=[])
    assert "Unsupported bulk op" in str(exc.value)


def test_summarize_bulk_counts_created_updated_deleted(data_manager):
    """Test summarize_bulk counts created, updated, and deleted."""
    raw = {
        "items": [
            {"index": {"_id": "1", "result": "created"}},
            {"update": {"_id": "2", "result": "updated"}},
            {"delete": {"_id": "3", "result": "deleted"}},
        ]
    }
    result = data_manager._summarize_bulk(raw)
    assert result == {
        "success": 3,
        "created": 1,
        "updated": 1,
        "deleted": 1,
        "failed": 0,
        "errors": [],
    }


def test_summarize_bulk_collects_errors_with_id_and_message(data_manager):
    """Test summarize_bulk collects errors with id and message."""
    raw = {
        "items": [
            {"index": {"_id": "1", "result": "created"}},
            {"update": {"_id": "2", "error": {"type": "conflict", "reason": "vconf"}}},
            {"delete": {"_id": "3", "error": {"type": "not_found", "reason": "gone"}}},
        ]
    }
    result = data_manager._summarize_bulk(raw)
    assert result["failed"] == 2
    assert result["errors"] == [
        {"_id": "2", "error": "conflict", "message": "vconf"},
        {"_id": "3", "error": "not_found", "message": "gone"},
    ]
    assert result["success"] == 1
    assert result["created"] == 1
    assert result["updated"] == 0
    assert result["deleted"] == 0


def test_summarize_bulk_handles_empty_items(data_manager):
    """Test summarize_bulk handles empty items list."""
    result = data_manager._summarize_bulk({"items": []})
    assert result == {
        "success": 0,
        "created": 0,
        "updated": 0,
        "deleted": 0,
        "failed": 0,
        "errors": [],
    }


# ---------------------- error translation ----------------------


def test_translate_es_error_http_exception_passthrough(data_manager):
    """Test that HTTPException is passed through unchanged."""
    original_exc = HTTPException(status_code=503, detail="Service unavailable")
    result = data_manager.translate_es_error(original_exc)
    assert result is original_exc


def test_translate_es_error_not_found_error(data_manager):
    """Test that NotFoundError is translated to 404."""
    not_found = NotFoundError(message="Not found", meta=MagicMock(status=404), body={})
    result = data_manager.translate_es_error(not_found)
    assert result.status_code == 404
    assert "Not found" in str(result.detail)


def test_translate_es_error_not_found_error_custom_detail(data_manager):
    """Test that NotFoundError uses custom detail when provided."""
    not_found = NotFoundError(message="Not found", meta=MagicMock(status=404), body={})
    result = data_manager.translate_es_error(
        not_found, not_found_detail="Custom not found message"
    )
    assert result.status_code == 404
    assert "Custom not found message" in str(result.detail)


def test_translate_es_error_bad_request_error(data_manager):
    """Test that BadRequestError is translated to 400 with ES reason."""
    bad_request = BadRequestError(
        message="Bad request",
        meta=MagicMock(status=400),
        body={"error": {"reason": "Field validation failed"}},
    )
    result = data_manager.translate_es_error(bad_request)
    assert result.status_code == 400
    assert "Field validation failed" in str(result.detail)


def test_translate_es_error_bad_request_error_custom_detail(data_manager):
    """Test that BadRequestError uses custom detail when provided."""
    bad_request = BadRequestError(
        message="Bad request",
        meta=MagicMock(status=400),
        body={"error": {"reason": "Field validation failed"}},
    )
    result = data_manager.translate_es_error(
        bad_request, bad_request_detail="Custom bad request message"
    )
    assert result.status_code == 400
    assert "Custom bad request message" in str(result.detail)


def test_translate_es_error_generic_exception(data_manager):
    """Test that generic Exception is translated to 500."""
    generic_exc = Exception("Something went wrong")
    result = data_manager.translate_es_error(generic_exc)
    assert result.status_code == 500
    assert "Something went wrong" in str(result.detail)


def test_translate_es_error_generic_exception_custom_detail(data_manager):
    """Test that generic Exception uses custom detail when provided."""
    generic_exc = Exception("Something went wrong")
    result = data_manager.translate_es_error(
        generic_exc, default_500_detail="Internal server error"
    )
    assert result.status_code == 500
    assert "Internal server error" in str(result.detail)


@pytest.mark.asyncio
async def test_apply_schema_defaults_no_defaults_short_circuits(
    monkeypatch, data_manager
):
    """If mapping has no meta.default anywhere, do not call update_by_query."""
    mapping = {"mappings": {"properties": {"status": {"type": "keyword"}}}}
    monkeypatch.setattr(
        data_manager, "get_index_mapping", AsyncMock(return_value=mapping)
    )
    spy_update = AsyncMock(
        return_value={"updated": 0, "total": 0, "attempt_count": 0, "attempts": []}
    )
    monkeypatch.setattr(data_manager, "update_by_query", spy_update)

    out = await data_manager.apply_schema_defaults("idx")

    assert out == {"updated": 0, "total": 0, "attempt_count": 0, "attempts": []}
    spy_update.assert_not_awaited()


@pytest.mark.asyncio
async def test_apply_schema_defaults_builds_filtered_query_and_forwards_tuning(
    monkeypatch, data_manager
):
    """Builds a missing-any query and painless script."""
    mapping = {
        "mappings": {
            "properties": {
                "status": {"type": "keyword", "meta": {"default": "not_started"}},
                "priority": {"type": "integer", "meta": {"default": 3}},
                "assignee": {
                    "type": "object",
                    "properties": {
                        "name": {"type": "keyword", "meta": {"default": "Unassigned"}}
                    },
                },
            }
        }
    }
    monkeypatch.setattr(
        data_manager, "get_index_mapping", AsyncMock(return_value=mapping)
    )
    called = AsyncMock(
        return_value={
            "updated": 5,
            "total": 5,
            "attempt_count": 1,
            "attempts": [{"updated": 5}],
        }
    )
    monkeypatch.setattr(data_manager.elastic_service, "update_by_query", called)

    out = await data_manager.apply_schema_defaults("idx")

    assert out["updated"] == 5
    # Inspect args
    kwargs = called.await_args.kwargs
    assert kwargs["index"] == "idx"
    assert kwargs["refresh"] is True
    # Tuning knobs forwarded:
    assert kwargs["slices"] == "auto"
    assert kwargs["requests_per_second"] == -1
    assert kwargs["timeout"] == "10m"
    assert kwargs["batch_size"] == 1000

    # Query shape: should be bool/should over exists negations and include script
    q = kwargs["query"]
    assert "script" in q and q["script"]["lang"] == "painless"
    fields = {"status", "priority", "assignee.name"}
    should = q["query"]["bool"]["should"]
    assert len(should) == len(fields)
    missing_set = {list(s["bool"]["must_not"]["exists"].values())[0] for s in should}
    assert missing_set == fields


# =========================
# _run_by_query (update)
# =========================


@pytest.mark.asyncio
async def test_run_by_query_success_with_retry_aggregation(
    monkeypatch, mock_es_service
):
    """Aggregates attempts and stops early once conflicts==0 & timed_out=False."""
    dm = DataManager(elastic_service=mock_es_service)

    # First attempt returns conflicts -> second attempt clean
    first = {
        "success": False,
        "updated": 5,
        "deleted": 0,
        "total": 10,
        "batches": 2,
        "noops": 0,
        "version_conflicts": 2,
        "timed_out": False,
        "failures": [],
    }
    second = {
        "success": True,
        "updated": 3,
        "deleted": 0,
        "total": 10,  # ES may repeat; DM records first_total
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_es_service.update_by_query = AsyncMock(side_effect=[first, second])

    # Avoid real sleeps; capture calls to verify exponential backoff once
    sleeps: list[float] = []

    async def _fake_sleep(s: float):
        sleeps.append(s)

    monkeypatch.setattr(asyncio, "sleep", _fake_sleep)

    res = await dm.update_by_query(
        index="idx", query={"query": {"match_all": {}}}, backoff_seconds=0.5
    )

    assert res["updated"] == 8
    assert res["attempt_count"] == 2
    assert res["total"] == 10
    assert res["version_conflicts"] == 2
    assert res["timed_out"] is False
    assert sleeps == [0.5]  # only slept between attempt 1 and 2

    # Calls to ES are minimal (DM doesn't pass tuning params here)
    mock_es_service.update_by_query.assert_any_await(
        index="idx", query={"query": {"match_all": {}}}, refresh=True
    )


@pytest.mark.asyncio
async def test_run_by_query_not_found_maps_to_404(mock_es_service):
    """Test NotFoundError from ES maps to HTTP 404."""
    dm = DataManager(elastic_service=mock_es_service)
    mock_es_service.update_by_query = AsyncMock(
        side_effect=NotFoundError(message="x", meta=MagicMock(status=404), body={})
    )

    with pytest.raises(HTTPException) as exc:
        await dm.update_by_query(index="missing", query={"query": {"match_all": {}}})
    assert exc.value.status_code == 404
    assert "Index not found" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_run_by_query_bad_request_maps_to_400_with_reason(mock_es_service):
    """Test BadRequestError from ES maps to HTTP 400 with ES reason."""
    dm = DataManager(elastic_service=mock_es_service)
    br = BadRequestError(
        message="bad",
        meta=MagicMock(status=400),
        body={"error": {"reason": "no script"}},
    )
    mock_es_service.update_by_query = AsyncMock(side_effect=br)

    with pytest.raises(HTTPException) as exc:
        await dm.update_by_query(index="idx", query={"query": {"term": {"x": "y"}}})
    assert exc.value.status_code == 400
    assert exc.value.detail == "no script"


@pytest.mark.asyncio
async def test_run_by_query_generic_exception_retries_then_500(
    monkeypatch, mock_es_service
):
    """Test generic Exception from ES triggers retries and then HTTP 500."""
    dm = DataManager(elastic_service=mock_es_service)
    mock_es_service.update_by_query = AsyncMock(
        side_effect=[Exception("boom1"), Exception("boom2"), Exception("boom3")]
    )

    sleeps: list[float] = []

    async def _fake_sleep(s: float):
        sleeps.append(s)

    monkeypatch.setattr(asyncio, "sleep", _fake_sleep)

    with pytest.raises(HTTPException) as exc:
        await dm.update_by_query(
            index="idx",
            query={"query": {"match_all": {}}},
            max_retries=3,
            backoff_seconds=0.5,
        )
    assert exc.value.status_code == 500
    # Exponential backoff: 0.5, then 1.0 (two sleeps between 3 attempts)
    assert sleeps == [0.5, 1.0]


@pytest.mark.asyncio
async def test_run_by_query_empty_query_400(data_manager):
    """Test that update_by_query with empty query raises HTTP 400."""
    with pytest.raises(HTTPException) as exc:
        await data_manager.update_by_query(index="idx", query=None)  # type: ignore[arg-type]
    assert exc.value.status_code == 400
    assert "Query body is required" in exc.value.detail


def test_build_missing_any_query_shape(data_manager):
    """Test building missing-any query shape."""
    q = data_manager._build_missing_any_query(["foo", "bar.baz"])
    assert q == {
        "bool": {
            "should": [
                {"bool": {"must_not": {"exists": {"field": "foo"}}}},
                {"bool": {"must_not": {"exists": {"field": "bar.baz"}}}},
            ],
            "minimum_should_match": 1,
        }
    }


def test_build_bulk_actions_create_update_delete(data_manager):
    """Test building bulk actions for create, update, and delete operations."""
    # create
    items_create = [{"body": {"a": 1}}, {"body": {"b": 2}}]
    act = data_manager._build_bulk_actions(op="create", index="idx", items=items_create)
    assert act == [
        {"create": {"_index": "idx"}},
        {"a": 1},
        {"create": {"_index": "idx"}},
        {"b": 2},
    ]

    # update with upsert
    items_update = [
        {"doc_id": "1", "body": {"x": 1}},
        {"doc_id": "2", "body": {"y": 2}},
    ]
    act = data_manager._build_bulk_actions(
        op="update", index="idx", items=items_update, upsert=True
    )
    assert act == [
        {"update": {"_id": "1", "_index": "idx"}},
        {"doc": {"x": 1}, "doc_as_upsert": True},
        {"update": {"_id": "2", "_index": "idx"}},
        {"doc": {"y": 2}, "doc_as_upsert": True},
    ]

    # delete
    act = data_manager._build_bulk_actions(op="delete", index="idx", items=["1", "2"])
    assert act == [
        {"delete": {"_id": "1", "_index": "idx"}},
        {"delete": {"_id": "2", "_index": "idx"}},
    ]


# ---------------------- delete_all_documents ----------------------


@pytest.mark.asyncio
async def test_delete_all_documents_success(data_manager):
    """Test successful deletion of all documents."""
    mock_result = {
        "success": True,
        "deleted": 250,
        "total": 250,
        "batches": 2,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
        "attempt_count": 1,
        "attempts": [{"deleted": 250, "version_conflicts": 0}],
    }

    data_manager.delete_by_query = AsyncMock(return_value=mock_result)

    result = await data_manager.delete_all_documents("claims")

    assert result["success"] is True
    assert result["deleted"] == 250
    assert result["total"] == 250
    assert result["timed_out"] is False
    assert result["attempt_count"] == 1
    data_manager.delete_by_query.assert_awaited_once_with(
        index="claims",
        query={"query": {"match_all": {}}},
        refresh=True,
    )


@pytest.mark.asyncio
async def test_delete_all_documents_with_retries(data_manager):
    """Test deletion with multiple attempts due to version conflicts."""
    mock_result = {
        "success": True,
        "deleted": 100,
        "total": 100,
        "batches": 3,
        "noops": 0,
        "version_conflicts": 5,
        "timed_out": False,
        "failures": [],
        "attempt_count": 2,
        "attempts": [
            {"deleted": 80, "version_conflicts": 5},
            {"deleted": 20, "version_conflicts": 0},
        ],
    }

    data_manager.delete_by_query = AsyncMock(return_value=mock_result)

    result = await data_manager.delete_all_documents("claims")

    assert result["success"] is True
    assert result["deleted"] == 100
    assert result["version_conflicts"] == 5
    assert result["attempt_count"] == 2
    data_manager.delete_by_query.assert_awaited_once()


@pytest.mark.asyncio
async def test_delete_all_documents_failure(data_manager):
    """Test error is raised if delete_by_query fails."""
    data_manager.delete_by_query = AsyncMock(
        side_effect=Exception("Elasticsearch failure")
    )

    with pytest.raises(Exception) as exc:
        await data_manager.delete_all_documents("claims")

    assert "Elasticsearch failure" in str(exc.value)
    data_manager.delete_by_query.assert_awaited_once()


@pytest.mark.asyncio
async def test_delete_all_documents_logging(data_manager, caplog):
    """Ensure logs are emitted when deleting all documents."""
    mock_result = {
        "success": True,
        "deleted": 20,
        "total": 20,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
        "attempt_count": 1,
        "attempts": [{"deleted": 20}],
    }

    data_manager.delete_by_query = AsyncMock(return_value=mock_result)

    with caplog.at_level("INFO"):
        await data_manager.delete_all_documents("claims")

    assert "Deleting ALL documents from index" in caplog.text
    assert "Finished deleting documents from index" in caplog.text
    assert "Deleted" in caplog.text


@pytest.mark.asyncio
async def test_reset_claim_processing_status_for_drift_success(data_manager):
    """Test successful schema drift status reset."""
    data_manager.elastic_service.client.search = AsyncMock(
        return_value={
            "_scroll_id": "scroll_1",
            "hits": {
                "total": {"value": 4},
                "hits": [
                    {"_id": "es_auto_id_1", "_source": {"id": "c1"}},
                    {"_id": "es_auto_id_2", "_source": {"source_claim_guid": "c2"}},
                    {"_id": "es_auto_id_3", "_source": {"claim_id": "c3"}},
                    {"_id": "es_auto_id_4", "_source": {"other_field": "val"}},
                ],
            },
        }
    )
    data_manager.elastic_service.client.scroll = AsyncMock(
        return_value={"_scroll_id": "scroll_1", "hits": {"hits": []}}
    )
    data_manager.elastic_service.client.clear_scroll = AsyncMock()

    data_manager.update_by_query = AsyncMock(
        return_value={
            "success": True,
            "updated": 2,
            "total": 2,
            "version_conflicts": 0,
            "failures": [],
        }
    )

    result = await data_manager.reset_claim_processing_status_for_drift(["new_field"])

    assert result["success"] is True
    assert result["updated"] == 2
    assert result["total_claims_missing_fields"] == 4

    # The join must use the real claim id from `_source.id`, not the
    # auto-generated ES doc _id.
    ubq_call = data_manager.update_by_query.call_args
    must_clauses = ubq_call.kwargs["query"]["query"]["bool"]["must"]
    terms_clause = must_clauses[0]["bool"]["should"][0]
    assert terms_clause["terms"]["source_claim_guid.keyword"] == [
        "c1",
        "es_auto_id_1",
        "c2",
        "es_auto_id_2",
        "c3",
        "es_auto_id_3",
        "es_auto_id_4",
    ]

    data_manager.elastic_service.client.search.assert_awaited_once()
    data_manager.update_by_query.assert_awaited_once()
    data_manager.elastic_service.client.clear_scroll.assert_awaited_once_with(
        scroll_id="scroll_1"
    )


@pytest.mark.asyncio
async def test_reset_claim_processing_status_for_drift_clear_scroll_error(
    data_manager, caplog
):
    """Test clear_scroll exception does not fail the whole process."""
    data_manager.elastic_service.client.search = AsyncMock(
        return_value={
            "_scroll_id": "scroll_err",
            "hits": {
                "total": {"value": 1},
                "hits": [{"_id": "err_1", "_source": {"id": "c1"}}],
            },
        }
    )
    data_manager.elastic_service.client.scroll = AsyncMock(
        return_value={"_scroll_id": "scroll_err", "hits": {"hits": []}}
    )
    data_manager.elastic_service.client.clear_scroll = AsyncMock(
        side_effect=Exception("Scroll mock error")
    )

    data_manager.update_by_query = AsyncMock(
        return_value={"success": True, "updated": 1, "total": 1}
    )

    with caplog.at_level("WARNING"):
        result = await data_manager.reset_claim_processing_status_for_drift(
            ["new_field"]
        )

    assert result["success"] is True
    assert "Failed to clear scroll context: Scroll mock error" in caplog.text


@pytest.mark.asyncio
async def test_reset_claim_processing_status_for_drift_no_hits(data_manager):
    """Test drift status reset when no documents match."""
    data_manager.elastic_service.client.search = AsyncMock(
        return_value={
            "_scroll_id": "scroll_1",
            "hits": {
                "total": {"value": 0},
                "hits": [],
            },
        }
    )
    data_manager.elastic_service.client.clear_scroll = AsyncMock()
    data_manager.update_by_query = AsyncMock()

    result = await data_manager.reset_claim_processing_status_for_drift(["new_field"])

    assert result["success"] is True
    assert result["updated"] == 0
    data_manager.update_by_query.assert_not_awaited()


@pytest.mark.asyncio
async def test_reset_claim_processing_status_for_drift_by_claim_id_success(
    data_manager,
):
    """Test successful claim_id-based drift reset for claim_services."""
    data_manager.elastic_service.client.search = AsyncMock(
        return_value={
            "_scroll_id": "scroll_1",
            "hits": {
                "total": {"value": 3},
                "hits": [
                    {"_id": "s1", "_source": {"claim_id": "C-1"}},
                    {"_id": "s2", "_source": {"claim_id": "C-2"}},
                    {"_id": "s3", "_source": {"claim_id": "C-1"}},  # dup claim_id
                ],
            },
        }
    )
    data_manager.elastic_service.client.scroll = AsyncMock(
        return_value={"_scroll_id": "scroll_1", "hits": {"hits": []}}
    )
    data_manager.elastic_service.client.clear_scroll = AsyncMock()

    data_manager.update_by_query = AsyncMock(
        return_value={
            "success": True,
            "updated": 2,
            "total": 2,
            "version_conflicts": 0,
            "failures": [],
        }
    )

    result = await data_manager.reset_claim_processing_status_for_drift_by_claim_id(
        "claim_services", ["new_field"]
    )

    assert result["success"] is True
    assert result["updated"] == 2
    assert result["total_source_docs_missing_fields"] == 3

    # search must target the source index, not 'claims' (for the first call)
    search_call = data_manager.elastic_service.client.search.call_args_list[0]
    assert search_call.kwargs["index"] == "claim_services"

    # The mock returns the exact same data for both the source index and claims
    # index search, so expanded_ids will gather {"s1", "s2", "s3", "C-1", "C-2"}
    ubq_call = data_manager.update_by_query.call_args
    assert ubq_call.kwargs["index"] == "claim_processing"

    terms_clause = ubq_call.kwargs["query"]["query"]["bool"]["must"][0]["bool"][
        "should"
    ][0]
    assert "source_claim_guid.keyword" in terms_clause["terms"]

    passed_ids = terms_clause["terms"]["source_claim_guid.keyword"]
    assert set(passed_ids) == {"C-1", "C-2", "s1", "s2", "s3"}
    status_clause = ubq_call.kwargs["query"]["query"]["bool"]["must"][1]["bool"][
        "should"
    ]
    assert {c["term"]["status"] for c in status_clause} == {"completed", "failed"}

    data_manager.elastic_service.client.clear_scroll.assert_awaited_once_with(
        scroll_id="scroll_1"
    )


@pytest.mark.asyncio
async def test_reset_claim_processing_status_for_drift_by_claim_id_no_hits(
    data_manager,
):
    """Test claim_id-based drift reset when no source documents match."""
    data_manager.elastic_service.client.search = AsyncMock(
        return_value={
            "_scroll_id": "scroll_1",
            "hits": {"total": {"value": 0}, "hits": []},
        }
    )
    data_manager.elastic_service.client.clear_scroll = AsyncMock()
    data_manager.update_by_query = AsyncMock()

    result = await data_manager.reset_claim_processing_status_for_drift_by_claim_id(
        "claim_encounters", ["new_field"]
    )

    assert result["success"] is True
    assert result["updated"] == 0
    data_manager.update_by_query.assert_not_awaited()


@pytest.mark.asyncio
async def test_reset_claim_processing_status_for_drift_by_claim_id_no_missing_fields(
    data_manager,
):
    """Test early return when missing_fields is empty."""
    data_manager.elastic_service.client.search = AsyncMock()
    data_manager.update_by_query = AsyncMock()

    result = await data_manager.reset_claim_processing_status_for_drift_by_claim_id(
        "claim_services", []
    )

    assert result["success"] is True
    assert result["updated"] == 0
    data_manager.elastic_service.client.search.assert_not_awaited()
    data_manager.update_by_query.assert_not_awaited()

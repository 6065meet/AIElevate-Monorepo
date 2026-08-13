"""Unit tests for the data API endpoints."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from elasticsearch import BadRequestError, NotFoundError
from fastapi import HTTPException

from app.models.document import (
    DocumentCreateResponse,
    DocumentDeleteResponse,
    DocumentUpdateResponse,
)


@pytest.fixture
def sample_indices():
    """Sample indices dictionary."""
    return {"index1": {}, "index2": {}}


@pytest.fixture
def sample_docs():
    """Sample list of documents."""
    return [
        {"doc_id": f"{i}", "index": "test", "file_name": f"doc{i}.txt"}
        for i in range(1, 11)
    ]


@pytest.fixture
def sample_properties():
    """Sample document properties."""
    return {"content": "test", "author": "AI"}


@pytest.mark.asyncio
async def test_get_all_indices_success(test_client, mock_data_manager, sample_indices):
    """Test successful retrieval of all indices."""
    mock_data_manager.get_all_indices = AsyncMock(return_value=sample_indices)
    resp = test_client.get("/api/v1/data/indices")
    assert resp.status_code == 200
    assert resp.json() == {"indices": ["index1", "index2"]}
    mock_data_manager.get_all_indices.assert_awaited_once()


@pytest.mark.asyncio
async def test_get_all_indices_error(test_client, mock_data_manager):
    """Test error handling when retrieving all indices."""
    mock_data_manager.get_all_indices = AsyncMock(
        side_effect=Exception("ES connection failed")
    )
    resp = test_client.get("/api/v1/data/indices")
    assert resp.status_code == 500
    assert "ES connection failed" in resp.json()["detail"]
    mock_data_manager.get_all_indices.assert_awaited_once()


# ---------- docs list ----------


@pytest.mark.asyncio
async def test_get_all_docs_success(test_client, mock_data_manager, sample_docs):
    """Test successful retrieval of all documents."""
    mock_data_manager.get_all_docs = AsyncMock(return_value=sample_docs)
    resp = test_client.get("/api/v1/data/indices/test/docs")
    assert resp.status_code == 200
    assert len(resp.json()["docs"]) == 10
    mock_data_manager.get_all_docs.assert_awaited_once_with("test", 10)


@pytest.mark.asyncio
async def test_get_all_docs_with_custom_size(
    test_client, mock_data_manager, sample_docs
):
    """Test retrieval of documents with custom size parameter."""
    mock_data_manager.get_all_docs = AsyncMock(return_value=sample_docs)
    size = 50
    resp = test_client.get(f"/api/v1/data/indices/test/docs?size={size}")
    assert resp.status_code == 200
    assert len(resp.json()["docs"]) == 10
    mock_data_manager.get_all_docs.assert_awaited_once_with("test", size)


@pytest.mark.asyncio
async def test_get_all_docs_size_too_small(test_client):
    """Test validation error for too small size parameter."""
    resp = test_client.get("/api/v1/data/indices/test/docs?size=0")
    assert resp.status_code == 422
    assert "greater than" in resp.json()["detail"][0]["msg"]


@pytest.mark.asyncio
async def test_get_all_docs_size_too_large(test_client):
    """Test validation error for too large size parameter."""
    resp = test_client.get("/api/v1/data/indices/test/docs?size=10001")
    assert resp.status_code == 422
    assert "less than or equal to" in resp.json()["detail"][0]["msg"]


@pytest.mark.asyncio
async def test_get_all_docs_not_found(test_client, mock_data_manager):
    """Test not found error when retrieving documents."""
    mock_data_manager.get_all_docs = AsyncMock(
        side_effect=HTTPException(404, "Index test not found")
    )
    resp = test_client.get("/api/v1/data/indices/test/docs")
    assert resp.status_code == 404
    assert "Index test not found" in resp.json()["detail"]
    mock_data_manager.get_all_docs.assert_awaited_once_with("test", 10)


@pytest.mark.asyncio
async def test_get_all_docs_error(test_client, mock_data_manager):
    """Test general error when retrieving documents."""
    mock_data_manager.get_all_docs = AsyncMock(side_effect=Exception("Query failed"))
    resp = test_client.get("/api/v1/data/indices/test/docs")
    assert resp.status_code == 500
    assert "Query failed" in resp.json()["detail"]
    mock_data_manager.get_all_docs.assert_awaited_once_with("test", 10)


# ---------- doc properties ----------


@pytest.mark.asyncio
async def test_get_doc_properties_success(
    test_client, mock_data_manager, sample_properties
):
    """Test successful retrieval of document properties."""
    mock_data_manager.get_doc_properties = AsyncMock(return_value=sample_properties)
    resp = test_client.get("/api/v1/data/indices/test/docs/123")
    assert resp.status_code == 200
    assert resp.json() == {"properties": sample_properties}
    mock_data_manager.get_doc_properties.assert_awaited_once_with("test", "123")


@pytest.mark.asyncio
async def test_get_doc_properties_not_found(test_client, mock_data_manager):
    """Test not found error for document properties."""
    mock_data_manager.get_doc_properties = AsyncMock(
        side_effect=HTTPException(404, "Document not found")
    )
    resp = test_client.get("/api/v1/data/indices/test/docs/123")
    assert resp.status_code == 404
    assert "Document not found" in resp.json()["detail"]
    mock_data_manager.get_doc_properties.assert_awaited_once_with("test", "123")


@pytest.mark.asyncio
async def test_get_doc_properties_error(test_client, mock_data_manager):
    """Test general error for document properties."""
    mock_data_manager.get_doc_properties = AsyncMock(
        side_effect=Exception("Document corrupted")
    )
    resp = test_client.get("/api/v1/data/indices/test/docs/123")
    assert resp.status_code == 500
    assert "Document corrupted" in resp.json()["detail"]
    mock_data_manager.get_doc_properties.assert_awaited_once_with("test", "123")


# ---------- create ----------


@pytest.mark.asyncio
async def test_create_document_success(test_client, mock_data_manager):
    """Test successful document creation."""
    test_index = "test_index"
    body = {"content": "new document"}
    mock_resp = DocumentCreateResponse(
        doc_id="doc_123", index=test_index, version=1, result="created"
    )
    mock_data_manager.create_document = AsyncMock(return_value=mock_resp)
    resp = test_client.post(
        f"/api/v1/data/indices/{test_index}/", json={"document_body": body}
    )
    assert resp.status_code == 201
    assert resp.json() == mock_resp.model_dump()
    mock_data_manager.create_document.assert_awaited_once_with(test_index, body, True)


@pytest.mark.asyncio
async def test_create_document_invalid_json(test_client):
    """Test invalid JSON error on document creation."""
    resp = test_client.post(
        "/api/v1/data/indices/test_index/",
        data="Invalid JSON",
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 422
    assert "JSON decode error" in resp.json()["detail"][0]["msg"]


@pytest.mark.asyncio
async def test_create_document_missing_body(test_client, mock_data_manager):
    """Test missing body error on document creation."""
    resp = test_client.post(
        "/api/v1/data/indices/test_index/", json={"document_body": None}
    )
    assert resp.status_code == 422
    # FastAPI validation prevents handler invocation
    assert not getattr(mock_data_manager.create_document, "await_count", 0)


@pytest.mark.asyncio
async def test_create_document_bad_request(test_client, mock_data_manager):
    """Test bad request error on document creation."""
    mock_data_manager.create_document = AsyncMock(
        side_effect=BadRequestError(
            message="Invalid data",
            meta=MagicMock(status=400),
            body={"error": {"reason": "Invalid"}},
        )
    )
    resp = test_client.post(
        "/api/v1/data/indices/test_index/", json={"document_body": {"invalid": "data"}}
    )
    assert resp.status_code == 400
    assert "Invalid" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_create_document_index_not_found(test_client, mock_data_manager):
    """Test index not found error on document creation."""
    mock_data_manager.create_document = AsyncMock(
        side_effect=NotFoundError(
            message="Index not found", meta=MagicMock(status=404), body={}
        )
    )
    resp = test_client.post(
        "/api/v1/data/indices/nonexistent_index/",
        json={"document_body": {"content": "x"}},
    )
    assert resp.status_code == 404
    assert "Index not found" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_create_document_general_error(test_client, mock_data_manager):
    """Test general error on document creation."""
    mock_data_manager.create_document = AsyncMock(
        side_effect=Exception("Database connection failed")
    )
    resp = test_client.post(
        "/api/v1/data/indices/failing_index/",
        json={"document_body": {"content": "bad"}},
    )
    assert resp.status_code == 500
    assert (
        resp.json()["detail"] == "Document creation failed: Database connection failed"
    )
    mock_data_manager.create_document.assert_awaited_once_with(
        "failing_index", {"content": "bad"}, True
    )


# ---------- update ----------


@pytest.mark.asyncio
async def test_update_document_success(test_client, mock_data_manager):
    """Test successful document update."""
    mock_data_manager.update_document = AsyncMock(return_value=None)
    resp = test_client.put(
        "/api/v1/data/indices/test_index/doc_123", json={"content": "updated"}
    )
    assert resp.status_code == 200
    assert (
        resp.json()
        == DocumentUpdateResponse(message="Document updated successfully").model_dump()
    )
    mock_data_manager.update_document.assert_awaited_once_with(
        "test_index", "doc_123", {"content": "updated"}, True
    )


@pytest.mark.asyncio
async def test_update_document_invalid_json(test_client):
    """Test invalid JSON error on document update."""
    resp = test_client.put(
        "/api/v1/data/indices/test_index/doc_123",
        data="Invalid JSON",
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 422
    assert "JSON decode error" in resp.json()["detail"][0]["msg"]


@pytest.mark.asyncio
async def test_update_document_bad_request(test_client, mock_data_manager):
    """Test bad request error on document update."""
    mock_data_manager.update_document = AsyncMock(
        side_effect=BadRequestError(
            message="Invalid document structure",
            meta=MagicMock(status=400),
            body={"error": {"reason": "Invalid"}},
        )
    )
    resp = test_client.put(
        "/api/v1/data/indices/test_index/doc_123", json={"invalid": "data"}
    )
    assert resp.status_code == 400
    assert "Invalid" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_update_document_not_found(test_client, mock_data_manager):
    """Test not found error on document update."""
    mock_data_manager.update_document = AsyncMock(
        side_effect=NotFoundError(
            message="Document not found",
            meta=MagicMock(status=404),
            body={"error": {"reason": "Document not found"}},
        )
    )
    resp = test_client.put(
        "/api/v1/data/indices/test_index/nonexistent_doc", json={"content": "update"}
    )
    assert resp.status_code == 404
    assert "Document not found" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_update_document_general_error(test_client, mock_data_manager):
    """Test general error on document update."""
    mock_data_manager.update_document = AsyncMock(side_effect=Exception("DB down"))
    resp = test_client.put(
        "/api/v1/data/indices/failing_index/doc_123", json={"content": "bad update"}
    )
    assert resp.status_code == 500
    assert "DB down" in resp.json()["detail"]


# ---------- delete ----------


@pytest.mark.asyncio
async def test_delete_document_success(test_client, mock_data_manager):
    """Test successful document deletion."""
    mock_data_manager.delete_document = AsyncMock(return_value=None)
    resp = test_client.delete("/api/v1/data/indices/test_index/doc_123")
    assert resp.status_code == 200
    assert (
        resp.json()
        == DocumentDeleteResponse(message="Document deleted successfully").model_dump()
    )
    mock_data_manager.delete_document.assert_awaited_once_with(
        "test_index", "doc_123", True
    )


@pytest.mark.asyncio
async def test_delete_document_not_found(test_client, mock_data_manager):
    """Test not found error on document deletion."""
    mock_data_manager.delete_document = AsyncMock(
        side_effect=NotFoundError(
            message="Document not found",
            meta=MagicMock(status=404),
            body={"error": {"reason": "Document not found"}},
        )
    )
    resp = test_client.delete("/api/v1/data/indices/test_index/missing_doc")
    assert resp.status_code == 404
    assert "Document not found" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_delete_document_bad_request(test_client, mock_data_manager):
    """Test bad request error on document deletion."""
    mock_data_manager.delete_document = AsyncMock(
        side_effect=BadRequestError(
            message="Invalid document ID",
            meta=MagicMock(status=400),
            body={"error": {"reason": "Invalid"}},
        )
    )
    resp = test_client.delete("/api/v1/data/indices/test_index/doc_123")
    assert resp.status_code == 400
    assert "Invalid" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_delete_document_general_error(test_client, mock_data_manager):
    """Test general error on document deletion."""
    mock_data_manager.delete_document = AsyncMock(
        side_effect=Exception("Database connection failed")
    )
    resp = test_client.delete("/api/v1/data/indices/failing_index/doc_123")
    assert resp.status_code == 500
    assert "Database connection failed" in resp.json()["detail"]


# ---------- raw search ----------


@pytest.mark.asyncio
async def test_raw_search_success(test_client, mock_data_manager):
    """Test successful raw search."""
    test_index = "test-index"
    test_query = {"query": {"match_all": {}}}
    mock_resp = {
        "hits": {
            "total": {"value": 2, "relation": "eq"},
            "max_score": 1.0,
            "hits": [
                {
                    "_index": test_index,
                    "_id": "1",
                    "_score": 1.0,
                    "_source": {"field": "value1"},
                },
                {
                    "_index": test_index,
                    "_id": "2",
                    "_score": 1.0,
                    "_source": {"field": "value2"},
                },
            ],
        }
    }
    mock_data_manager.raw_search = AsyncMock(return_value=mock_resp)
    resp = test_client.post(
        f"/api/v1/data/indices/{test_index}/search", json=test_query
    )
    assert resp.status_code == 200
    assert resp.json() == mock_resp
    mock_data_manager.raw_search.assert_awaited_once_with(test_index, test_query)


@pytest.mark.asyncio
async def test_raw_search_bad_request(test_client, mock_data_manager):
    """Test bad request error on raw search."""
    mock_data_manager.raw_search = AsyncMock(
        side_effect=HTTPException(400, "Bad query")
    )
    resp = test_client.post(
        "/api/v1/data/indices/test-index/search",
        json={"query": {"invalid_syntax": True}},
    )
    assert resp.status_code == 400
    assert resp.json()["detail"] == "Bad query"
    mock_data_manager.raw_search.assert_awaited_once()


@pytest.mark.asyncio
async def test_raw_search_index_not_found(test_client, mock_data_manager):
    """Test index not found error on raw search."""
    mock_data_manager.raw_search = AsyncMock(
        side_effect=HTTPException(404, "Index not found")
    )
    resp = test_client.post(
        "/api/v1/data/indices/nonexistent-index/search",
        json={"query": {"match_all": {}}},
    )
    assert resp.status_code == 404
    assert resp.json()["detail"] == "Index not found"
    mock_data_manager.raw_search.assert_awaited_once()


@pytest.mark.asyncio
async def test_raw_search_invalid_json(test_client):
    """Test invalid JSON error on raw search."""
    resp = test_client.post(
        "/api/v1/data/indices/test-index/search",
        data="not a real json",
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 422
    assert "JSON decode error" in resp.json()["detail"][0]["msg"]


# ---------- bulk update ----------


@pytest.mark.asyncio
async def test_bulk_update_documents_success(test_client, mock_data_manager):
    """Test successful bulk update of documents."""
    mock_data_manager.bulk_update_documents = AsyncMock(
        return_value={
            "success": 2,
            "created": 0,
            "updated": 2,
            "deleted": 0,
            "failed": 0,
            "errors": [],
        }
    )
    resp = test_client.put(
        "/api/v1/data/indices/test_index/docs/bulk",
        json=[
            {"_id": "doc1", "body": {"field": "value1"}},
            {"_id": "doc2", "body": {"field": "value2"}},
        ],
    )
    assert resp.status_code == 200
    assert resp.json() == {
        "success": 2,
        "created": 0,
        "updated": 2,
        "deleted": 0,
        "failed": 0,
        "errors": [],
    }


@pytest.mark.asyncio
async def test_bulk_update_empty_documents(test_client):
    """Test error for empty bulk update request."""
    resp = test_client.put("/api/v1/data/indices/test_index/docs/bulk", json=[])
    assert resp.status_code == 400
    assert "At least one document is required" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_bulk_update_partial_success(test_client, mock_data_manager):
    """Test partial success in bulk update."""
    mock_data_manager.bulk_update_documents = AsyncMock(
        return_value={
            "success": 1,
            "created": 0,
            "updated": 1,
            "deleted": 0,
            "failed": 1,
            "errors": [
                {"_id": "doc2", "error": "validation", "message": "Invalid field"}
            ],
        }
    )
    resp = test_client.put(
        "/api/v1/data/indices/test_index/docs/bulk",
        json=[
            {"_id": "doc1", "body": {"field": "valid"}},
            {"_id": "doc2", "body": {"field": "invalid"}},
        ],
    )
    assert resp.status_code == 200
    j = resp.json()
    assert (
        j["success"] == 1
        and j["updated"] == 1
        and j["failed"] == 1
        and len(j["errors"]) == 1
    )


@pytest.mark.asyncio
async def test_bulk_update_invalid_json(test_client):
    """Test invalid JSON error on bulk update."""
    resp = test_client.put(
        "/api/v1/data/indices/test_index/docs/bulk",
        data="invalid json",
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 422
    assert "JSON decode error" in resp.json()["detail"][0]["msg"]


@pytest.mark.asyncio
async def test_bulk_update_index_not_found(test_client, mock_data_manager):
    """Test index not found error on bulk update."""
    mock_data_manager.bulk_update_documents = AsyncMock(
        side_effect=HTTPException(404, "Index not found")
    )
    resp = test_client.put(
        "/api/v1/data/indices/missing_index/docs/bulk",
        json=[{"_id": "doc1", "body": {"field": "value"}}],
    )
    assert resp.status_code == 404
    assert "Index not found" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_bulk_update_bad_request(test_client, mock_data_manager):
    """Test bad request error on bulk update."""
    mock_data_manager.bulk_update_documents = AsyncMock(
        side_effect=HTTPException(400, "Invalid document structure")
    )
    resp = test_client.put(
        "/api/v1/data/indices/test_index/docs/bulk",
        json=[{"_id": "doc1", "body": {"invalid_field": "value"}}],
    )
    assert resp.status_code == 400
    assert "Invalid document structure" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_bulk_update_generic_error(test_client, mock_data_manager):
    """Test generic error on bulk update."""
    mock_data_manager.bulk_update_documents = AsyncMock(
        side_effect=Exception("Unexpected error")
    )
    resp = test_client.put(
        "/api/v1/data/indices/test_index/docs/bulk",
        json=[{"_id": "doc1", "body": {"field": "value"}}],
    )
    assert resp.status_code == 500
    assert "Internal server error" in resp.json()["detail"]


# ---------- bulk delete ----------


@pytest.mark.asyncio
async def test_bulk_delete_documents_success(test_client, mock_data_manager):
    """Test successful bulk deletion of documents."""
    mock_data_manager.bulk_delete_documents = AsyncMock(
        return_value={
            "success": 2,
            "updated": 0,
            "created": 0,
            "deleted": 2,
            "failed": 1,
            "errors": [
                {"_id": "doc3", "error": "not_found", "message": "Document not found"}
            ],
        }
    )
    resp = test_client.request(
        "DELETE",
        "/api/v1/data/indices/test_index/docs/bulk",
        json={"doc_ids": ["doc1", "doc2", "doc3"]},
    )
    assert resp.status_code == 200
    assert resp.json()["success"] == 2


@pytest.mark.asyncio
async def test_bulk_delete_documents_empty_list(test_client):
    """Test error for empty bulk delete request."""
    resp = test_client.request(
        "DELETE", "/api/v1/data/indices/test_index/docs/bulk", json={"doc_ids": []}
    )
    assert resp.status_code == 400
    assert "At least one document ID is required" in resp.json()["detail"]


@pytest.mark.asyncio
async def test_bulk_delete_documents_invalid_json(test_client):
    """Test invalid JSON error on bulk delete."""
    resp = test_client.request(
        "DELETE",
        "/api/v1/data/indices/test_index/docs/bulk",
        data="invalid json",
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 422
    assert "JSON decode error" in resp.json()["detail"][0]["msg"]


@pytest.mark.asyncio
async def test_bulk_delete_documents_internal_error(test_client, mock_data_manager):
    """Test internal error on bulk delete."""
    mock_data_manager.bulk_delete_documents = AsyncMock(
        side_effect=Exception("Unexpected failure")
    )
    resp = test_client.request(
        "DELETE",
        "/api/v1/data/indices/test_index/docs/bulk",
        json={"doc_ids": ["doc1", "doc2"]},
    )
    assert resp.status_code == 500
    assert "Internal server error" in resp.json()["detail"]


# ---------- field search ----------


@pytest.mark.asyncio
async def test_search_field_success(test_client, mock_data_manager):
    """Test successful field search."""
    index = "test-index"
    req = {
        "path": "title.keyword",
        "operator": "term",
        "value": "Example",
        "size": 5,
        "from": 0,
    }
    mock_resp = {
        "hits": {
            "total": {"value": 1, "relation": "eq"},
            "max_score": 1.0,
            "hits": [
                {
                    "_index": index,
                    "_id": "1",
                    "_score": 1.0,
                    "_source": {"title": "Example"},
                }
            ],
        }
    }
    mock_data_manager.search_field = AsyncMock(return_value=mock_resp)
    resp = test_client.post(f"/api/v1/data/indices/{index}/search/field", json=req)
    assert resp.status_code == 200
    assert resp.json() == mock_resp
    assert mock_data_manager.search_field.await_count == 1
    called_index, called_req = mock_data_manager.search_field.call_args.args
    assert called_index == index
    assert called_req.path == req["path"]
    assert called_req.operator == req["operator"]
    assert called_req.value == req["value"]
    assert called_req.size == req["size"]
    assert called_req.from_ == req["from"]


@pytest.mark.asyncio
async def test_search_field_bad_request(test_client, mock_data_manager):
    """Test bad request error on field search."""
    mock_data_manager.search_field = AsyncMock(
        side_effect=HTTPException(400, "Invalid field search request")
    )
    resp = test_client.post(
        "/api/v1/data/indices/test-index/search/field",
        json={"path": "title", "operator": "term", "value": None},
    )
    assert resp.status_code == 400
    assert resp.json()["detail"] == "Invalid field search request"
    assert mock_data_manager.search_field.await_count == 1


@pytest.mark.asyncio
async def test_search_field_index_not_found(test_client, mock_data_manager):
    """Test index not found error on field search."""
    mock_data_manager.search_field = AsyncMock(
        side_effect=HTTPException(404, "Index not found")
    )
    resp = test_client.post(
        "/api/v1/data/indices/missing-index/search/field",
        json={"path": "title", "operator": "term", "value": "x"},
    )
    assert resp.status_code == 404
    assert resp.json()["detail"] == "Index not found"
    assert mock_data_manager.search_field.await_count == 1


@pytest.mark.asyncio
async def test_search_field_invalid_json(test_client):
    """Test invalid JSON error on field search."""
    resp = test_client.post(
        "/api/v1/data/indices/test-index/search/field",
        data="not json",
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 422
    assert "JSON decode error" in resp.json()["detail"][0]["msg"]


# ---------- mapping ----------


@pytest.mark.asyncio
async def test_get_index_mapping_success(test_client, mock_data_manager):
    """Test successful retrieval of index mapping."""
    mock_data_manager.get_index_mapping = AsyncMock(
        return_value={"properties": {"title": {"type": "keyword"}}}
    )
    resp = test_client.get("/api/v1/data/indices/test-index/mapping")
    assert resp.status_code == 200
    mock_data_manager.get_index_mapping.assert_awaited_once_with("test-index")


@pytest.mark.asyncio
async def test_get_index_mapping_not_found(test_client, mock_data_manager):
    """Test not found error for index mapping."""
    mock_data_manager.get_index_mapping = AsyncMock(
        side_effect=HTTPException(404, "Mapping not found")
    )
    resp = test_client.get("/api/v1/data/indices/missing-index/mapping")
    assert resp.status_code == 404
    assert resp.json()["detail"] == "Mapping not found"
    mock_data_manager.get_index_mapping.assert_awaited_once_with("missing-index")


@pytest.mark.asyncio
async def test_get_index_mapping_general_error(test_client, mock_data_manager):
    """Test general error for index mapping."""
    mock_data_manager.get_index_mapping = AsyncMock(
        side_effect=Exception("Backend failure")
    )
    resp = test_client.get("/api/v1/data/indices/test-index/mapping")
    assert resp.status_code == 500
    assert "Backend failure" in resp.json()["detail"]
    mock_data_manager.get_index_mapping.assert_awaited_once_with("test-index")


# ---------- delete / update by query ----------


@pytest.mark.asyncio
async def test_delete_by_query_success_default_refresh(test_client, mock_data_manager):
    """Test successful delete by query with default refresh."""
    summary = {
        "success": True,
        "deleted": 3,
        "total": 3,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_data_manager.delete_by_query = AsyncMock(return_value=summary)
    payload = {"query": {"term": {"status": {"value": "trash"}}}}
    resp = test_client.post(
        "/api/v1/data/indices/test/docs/delete-by-query", json=payload
    )
    assert resp.status_code == 200
    assert resp.json() == summary
    mock_data_manager.delete_by_query.assert_awaited_once_with("test", payload, True)


@pytest.mark.asyncio
async def test_delete_by_query_success_refresh_false(test_client, mock_data_manager):
    """Test successful delete by query with refresh false."""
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
    mock_data_manager.delete_by_query = AsyncMock(return_value=summary)
    payload = {"query": {"term": {"category": {"value": "junk"}}}}
    resp = test_client.post(
        "/api/v1/data/indices/test/docs/delete-by-query?refresh=false", json=payload
    )
    assert resp.status_code == 200
    assert resp.json() == summary
    mock_data_manager.delete_by_query.assert_awaited_once_with("test", payload, False)


@pytest.mark.asyncio
async def test_delete_by_query_bad_request(test_client, mock_data_manager):
    """Test bad request error on delete by query."""
    mock_data_manager.delete_by_query = AsyncMock(
        side_effect=HTTPException(400, "Validation failed")
    )
    payload = {"query": {"match": {"content": {"query": ""}}}}
    resp = test_client.post(
        "/api/v1/data/indices/test/docs/delete-by-query", json=payload
    )
    assert resp.status_code == 400
    assert resp.json()["detail"] == "Validation failed"
    mock_data_manager.delete_by_query.assert_awaited_once_with("test", payload, True)


@pytest.mark.asyncio
async def test_delete_by_query_index_not_found(test_client, mock_data_manager):
    """Test index not found error on delete by query."""
    mock_data_manager.delete_by_query = AsyncMock(
        side_effect=HTTPException(404, "Index not found")
    )
    payload = {"query": {"term": {"status": {"value": "trash"}}}}
    resp = test_client.post(
        "/api/v1/data/indices/missing/docs/delete-by-query", json=payload
    )
    assert resp.status_code == 404
    assert resp.json()["detail"] == "Index not found"
    mock_data_manager.delete_by_query.assert_awaited_once_with("missing", payload, True)


@pytest.mark.asyncio
async def test_delete_by_query_unexpected_error(test_client, mock_data_manager):
    """Test unexpected error on delete by query."""
    mock_data_manager.delete_by_query = AsyncMock(side_effect=Exception("boom"))
    payload = {"query": {"match_all": {}}}
    resp = test_client.post(
        "/api/v1/data/indices/test/docs/delete-by-query", json=payload
    )
    assert resp.status_code == 500
    assert "boom" in resp.json()["detail"]
    mock_data_manager.delete_by_query.assert_awaited_once_with("test", payload, True)


@pytest.mark.asyncio
async def test_delete_by_query_invalid_json(test_client):
    """Test invalid JSON error on delete by query."""
    resp = test_client.post(
        "/api/v1/data/indices/test/docs/delete-by-query",
        data="this is not json",
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 422
    assert "JSON decode error" in resp.json()["detail"][0]["msg"]


@pytest.mark.asyncio
async def test_update_by_query_success_default_refresh(test_client, mock_data_manager):
    """Test successful update by query with default refresh."""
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
    mock_data_manager.update_by_query = AsyncMock(return_value=summary)
    payload = {"query": {"term": {"status": {"value": "stale"}}}}
    resp = test_client.post(
        "/api/v1/data/indices/test/docs/update-by-query", json=payload
    )
    assert resp.status_code == 200
    assert resp.json() == summary
    mock_data_manager.update_by_query.assert_awaited_once_with("test", payload, True)


@pytest.mark.asyncio
async def test_update_by_query_success_refresh_false(test_client, mock_data_manager):
    """Test successful update by query with refresh false."""
    summary = {
        "success": True,
        "updated": 2,
        "total": 2,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_data_manager.update_by_query = AsyncMock(return_value=summary)
    payload = {"query": {"term": {"category": {"value": "news"}}}}
    resp = test_client.post(
        "/api/v1/data/indices/test/docs/update-by-query?refresh=false", json=payload
    )
    assert resp.status_code == 200
    assert resp.json() == summary
    mock_data_manager.update_by_query.assert_awaited_once_with("test", payload, False)


@pytest.mark.asyncio
async def test_update_by_query_bad_request(test_client, mock_data_manager):
    """Test bad request error on update by query."""
    mock_data_manager.update_by_query = AsyncMock(
        side_effect=HTTPException(400, "Script error")
    )
    payload = {"query": {"match_all": {}}}
    resp = test_client.post(
        "/api/v1/data/indices/test/docs/update-by-query", json=payload
    )
    assert resp.status_code == 400
    assert resp.json()["detail"] == "Script error"
    mock_data_manager.update_by_query.assert_awaited_once_with("test", payload, True)


@pytest.mark.asyncio
async def test_update_by_query_index_not_found(test_client, mock_data_manager):
    """Test index not found error on update by query."""
    mock_data_manager.update_by_query = AsyncMock(
        side_effect=HTTPException(404, "Index not found")
    )
    payload = {"query": {"term": {"status": {"value": "x"}}}}
    resp = test_client.post(
        "/api/v1/data/indices/missing/docs/update-by-query", json=payload
    )
    assert resp.status_code == 404
    assert resp.json()["detail"] == "Index not found"
    mock_data_manager.update_by_query.assert_awaited_once_with("missing", payload, True)


@pytest.mark.asyncio
async def test_update_by_query_unexpected_error(test_client, mock_data_manager):
    """Test unexpected error on update by query."""
    mock_data_manager.update_by_query = AsyncMock(side_effect=Exception("kaboom"))
    payload = {"query": {"range": {"timestamp": {"gte": "now-7d"}}}}
    resp = test_client.post(
        "/api/v1/data/indices/test/docs/update-by-query", json=payload
    )
    assert resp.status_code == 500
    assert "kaboom" in resp.json()["detail"]
    mock_data_manager.update_by_query.assert_awaited_once_with("test", payload, True)


@pytest.mark.asyncio
async def test_update_by_query_invalid_json(test_client):
    """Test invalid JSON error on update by query."""
    resp = test_client.post(
        "/api/v1/data/indices/test/docs/update-by-query",
        data="not-json",
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 422
    assert "JSON decode error" in resp.json()["detail"][0]["msg"]


@pytest.mark.asyncio
async def test_raw_search_es_unavailable_returns_503(test_client, mock_data_manager):
    """HTTPException 503 from DataManager.raw_search should be passed through."""
    mock_data_manager.raw_search = AsyncMock(
        side_effect=HTTPException(503, "Elasticsearch unavailable")
    )

    resp = test_client.post(
        "/api/v1/data/indices/test-index/search",
        json={"query": {"match_all": {}}},
    )

    assert resp.status_code == 503
    assert resp.json()["detail"] == "Elasticsearch unavailable"
    mock_data_manager.raw_search.assert_awaited_once_with(
        "test-index", {"query": {"match_all": {}}}
    )


@pytest.mark.asyncio
async def test_get_all_indices_es_unavailable_returns_503(
    test_client, mock_data_manager
):
    """HTTPException 503 from DataManager.get_all_indices should be passed through."""
    mock_data_manager.get_all_indices = AsyncMock(
        side_effect=HTTPException(503, "ES unavailable")
    )

    resp = test_client.get("/api/v1/data/indices")
    assert resp.status_code == 503
    assert resp.json()["detail"] == "ES unavailable"
    mock_data_manager.get_all_indices.assert_awaited_once()

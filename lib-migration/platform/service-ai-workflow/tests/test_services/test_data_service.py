"""Async tests for the DataServiceClient."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import HTTPStatusError, Request, RequestError, Response, TimeoutException

from app.services.data import DataServiceClient, DataServiceUnavailable


@pytest.fixture
def data_service():
    """Fixture to create a DataServiceClient with mocked APIClient."""
    with patch("app.services.data.APIClient") as MockClient:
        instance = MockClient.return_value
        instance.get = AsyncMock()
        instance.post = AsyncMock()
        instance.put = AsyncMock()
        instance.delete = AsyncMock()
        service = DataServiceClient()
        service.client = instance  # Ensure mocked client is injected
        yield service


def make_http_error(status: int = 500):
    """Create an HTTPStatusError with mocked request and response."""
    req = Request("GET", "http://mock")
    res = Response(status_code=status, request=req)
    return HTTPStatusError("error", request=req, response=res)


@pytest.mark.asyncio
async def test_get_all_indices_success(data_service):
    """Test successful retrieval of all indices."""
    mock_response = AsyncMock()
    mock_response.json = MagicMock(return_value={"indices": ["a", "b"]})
    data_service.client.get.return_value = mock_response

    result = await data_service.get_all_indices()
    assert result == {"indices": ["a", "b"]}


@pytest.mark.asyncio
async def test_get_all_indices_timeout(data_service):
    """Test timeout handling in get_all_indices."""
    data_service.client.get.side_effect = TimeoutException("timeout")
    with pytest.raises(DataServiceUnavailable):
        await data_service.get_all_indices()


@pytest.mark.asyncio
async def test_get_doc_properties_http_error(data_service):
    """Test error handling in get_doc_properties."""
    data_service.client.get.side_effect = make_http_error()
    with pytest.raises(HTTPStatusError):
        await data_service.get_doc_properties("index", "doc-id")


@pytest.mark.asyncio
async def test_create_document_success(data_service):
    """Test successful document creation."""
    mock_response = AsyncMock()
    mock_response.json = MagicMock(return_value={"doc_id": "abc"})
    data_service.client.post.return_value = mock_response

    result = await data_service.create_document("index", {"key": "val"})

    assert result == {"doc_id": "abc"}
    data_service.client.post.assert_awaited_once_with(
        "/api/v1/data/indices/index", data={"document_body": {"key": "val"}}
    )


@pytest.mark.asyncio
async def test_bulk_create_success(data_service):
    """Test successful bulk document creation."""
    mock_response = AsyncMock()
    mock_response.json = MagicMock(
        return_value={
            "items": [
                {"index": {"_id": "doc1", "status": "created"}},
                {"index": {"_id": "doc2", "status": "created"}},
            ],
            "errors": False,
            "took": 25,
        }
    )
    data_service.client.post.return_value = mock_response

    documents = [
        {"body": {"title": "Document 1", "content": "Content 1"}},
        {"body": {"title": "Document 2", "content": "Content 2"}},
    ]
    result = await data_service.bulk_create("test_index", documents)

    assert result == {
        "items": [
            {"index": {"_id": "doc1", "status": "created"}},
            {"index": {"_id": "doc2", "status": "created"}},
        ],
        "errors": False,
        "took": 25,
    }
    data_service.client.post.assert_awaited_once_with(
        "/api/v1/data/indices/test_index/docs/bulk", data=documents
    )


@pytest.mark.asyncio
async def test_bulk_create_http_error(data_service):
    """Test error handling in bulk_create."""
    data_service.client.post.side_effect = make_http_error(400)
    documents = [{"body": {"key": "value"}}]

    with pytest.raises(HTTPStatusError):
        await data_service.bulk_create("test_index", documents)


@pytest.mark.asyncio
async def test_search_docs_request_error(data_service):
    """Test error handling in search_docs."""
    data_service.client.post.side_effect = RequestError("failed")
    with pytest.raises(DataServiceUnavailable):
        await data_service.search_docs("index", {"query": {}})


@pytest.mark.asyncio
async def test_update_document_success(data_service):
    """Test successful document update."""
    mock_response = AsyncMock()
    mock_response.json = MagicMock(return_value={"updated": True})
    data_service.client.put.return_value = mock_response

    result = await data_service.update_document("index", "doc-id", {"a": 1})
    assert result == {"updated": True}
    data_service.client.put.assert_awaited_once_with(
        "/api/v1/data/indices/index/doc-id", data={"a": 1}
    )


@pytest.mark.asyncio
async def test_update_document_http_error(data_service):
    """Test error handling in update_document."""
    data_service.client.put.side_effect = make_http_error(400)
    with pytest.raises(HTTPStatusError):
        await data_service.update_document("index", "id", {"foo": "bar"})


@pytest.mark.asyncio
async def test_delete_document_success(data_service):
    """Test successful document deletion."""
    mock_response = AsyncMock()
    mock_response.json = MagicMock(return_value={"deleted": True})
    data_service.client.delete.return_value = mock_response

    result = await data_service.delete_document("index", "doc-id")
    assert result == {"deleted": True}
    data_service.client.delete.assert_awaited_once_with(
        "/api/v1/data/indices/index/doc-id"
    )


@pytest.mark.asyncio
async def test_delete_document_request_error(data_service):
    """Test error handling in delete_document."""
    data_service.client.delete.side_effect = RequestError("oops")
    with pytest.raises(DataServiceUnavailable):
        await data_service.delete_document("index", "doc-id")


@pytest.mark.asyncio
async def test_delete_by_query_success_default_refresh():
    """Test successful deletion with default refresh=true."""
    client = DataServiceClient()
    mock_api = MagicMock()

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
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = summary

    mock_api.post = AsyncMock(return_value=mock_resp)
    client.client = mock_api

    payload = {"query": {"term": {"status": {"value": "trash"}}}}
    result = await client.delete_by_query("test", payload)

    assert result == summary
    mock_api.post.assert_awaited_once_with(
        "/api/v1/data/indices/test/docs/delete-by-query?refresh=true",
        data=payload,
    )


@pytest.mark.asyncio
async def test_delete_by_query_success_refresh_false():
    """Test successful deletion with refresh=false."""
    client = DataServiceClient()
    mock_api = MagicMock()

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
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = summary

    mock_api.post = AsyncMock(return_value=mock_resp)
    client.client = mock_api

    payload = {"query": {"term": {"category": {"value": "junk"}}}}
    result = await client.delete_by_query("test", payload, refresh=False)

    assert result == summary
    mock_api.post.assert_awaited_once_with(
        "/api/v1/data/indices/test/docs/delete-by-query?refresh=false",
        data=payload,
    )


@pytest.mark.asyncio
async def test_delete_by_query_timeout_maps_to_service_unavailable():
    """Test timeout handling in delete_by_query."""
    client = DataServiceClient()
    mock_api = MagicMock()
    mock_api.post = AsyncMock(side_effect=TimeoutException("timeout"))
    client.client = mock_api

    payload = {"query": {"match_all": {}}}
    with pytest.raises(DataServiceUnavailable) as exc:
        await client.delete_by_query("test", payload)
    assert "Failed to contact" in str(exc.value)


@pytest.mark.asyncio
async def test_delete_by_query_request_error_maps_to_service_unavailable():
    """Test request error handling in delete_by_query."""
    client = DataServiceClient()
    mock_api = MagicMock()
    mock_api.post = AsyncMock(side_effect=RequestError("boom", request=None))
    client.client = mock_api

    payload = {"query": {"match_all": {}}}
    with pytest.raises(DataServiceUnavailable):
        await client.delete_by_query("test", payload)


@pytest.mark.asyncio
async def test_delete_by_query_http_status_error_bubbles():
    """Test HTTP status error handling in delete_by_query."""
    client = DataServiceClient()
    mock_api = MagicMock()

    # Construct an HTTPStatusError
    req = Request(
        "POST", "http://service/api/v1/data/indices/test/docs/delete-by-query"
    )
    resp = Response(400, request=req)
    http_err = HTTPStatusError("bad request", request=req, response=resp)

    mock_api.post = AsyncMock(side_effect=http_err)
    client.client = mock_api

    payload = {"query": {"match": {"content": {"query": ""}}}}
    with pytest.raises(HTTPStatusError):
        await client.delete_by_query("test", payload)


@pytest.mark.asyncio
async def test_update_by_query_success_default_refresh():
    """Test successful update with default refresh=true."""
    client = DataServiceClient()
    mock_api = MagicMock()

    summary = {
        "success": True,
        "updated": 4,
        "total": 4,
        "batches": 1,
        "noops": 0,
        "version_conflicts": 0,
        "timed_out": False,
        "failures": [],
    }
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = summary

    mock_api.post = AsyncMock(return_value=mock_resp)
    client.client = mock_api

    payload = {"query": {"term": {"status": {"value": "stale"}}}}
    result = await client.update_by_query("test", payload)

    assert result == summary
    mock_api.post.assert_awaited_once_with(
        "/api/v1/data/indices/test/docs/update-by-query?refresh=true",
        data=payload,
    )


@pytest.mark.asyncio
async def test_update_by_query_success_refresh_false():
    """Test successful update with refresh=false."""
    client = DataServiceClient()
    mock_api = MagicMock()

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
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = summary

    mock_api.post = AsyncMock(return_value=mock_resp)
    client.client = mock_api

    payload = {"query": {"term": {"category": {"value": "news"}}}}
    result = await client.update_by_query("test", payload, refresh=False)

    assert result == summary
    mock_api.post.assert_awaited_once_with(
        "/api/v1/data/indices/test/docs/update-by-query?refresh=false",
        data=payload,
    )


@pytest.mark.asyncio
async def test_update_by_query_timeout_maps_to_service_unavailable():
    """TimeoutException should be converted to DataServiceUnavailable."""
    client = DataServiceClient()
    mock_api = MagicMock()
    mock_api.post = AsyncMock(side_effect=TimeoutException("timeout"))
    client.client = mock_api

    payload = {"query": {"match_all": {}}}
    with pytest.raises(DataServiceUnavailable) as exc:
        await client.update_by_query("test", payload)
    assert "Failed to contact" in str(exc.value)


@pytest.mark.asyncio
async def test_update_by_query_request_error_maps_to_service_unavailable():
    """RequestError should be converted to DataServiceUnavailable."""
    client = DataServiceClient()
    mock_api = MagicMock()
    mock_api.post = AsyncMock(side_effect=RequestError("boom", request=None))
    client.client = mock_api

    payload = {"query": {"match_all": {}}}
    with pytest.raises(DataServiceUnavailable):
        await client.update_by_query("test", payload)


@pytest.mark.asyncio
async def test_update_by_query_http_status_error_bubbles():
    """HTTPStatusError should bubble up to the caller."""
    client = DataServiceClient()
    mock_api = MagicMock()

    req = Request(
        "POST", "http://service/api/v1/data/indices/test/docs/update-by-query"
    )
    resp = Response(400, request=req)
    http_err = HTTPStatusError("bad request", request=req, response=resp)

    mock_api.post = AsyncMock(side_effect=http_err)
    client.client = mock_api

    payload = {"query": {"match": {"content": {"query": ""}}}}
    with pytest.raises(HTTPStatusError):
        await client.update_by_query("test", payload)

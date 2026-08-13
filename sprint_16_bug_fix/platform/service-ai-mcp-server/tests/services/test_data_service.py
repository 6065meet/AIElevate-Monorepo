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
        "/api/v1/data/indices/index/docs/doc-id"
    )


@pytest.mark.asyncio
async def test_delete_document_request_error(data_service):
    """Test error handling in delete_document."""
    data_service.client.delete.side_effect = RequestError("oops")
    with pytest.raises(DataServiceUnavailable):
        await data_service.delete_document("index", "doc-id")

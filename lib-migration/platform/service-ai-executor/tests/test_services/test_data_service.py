"""Service for interacting with the Dify API."""

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.services.data import DataService


@pytest.fixture
def mock_client():
    """Mock the underlying APIClient."""
    return AsyncMock()


@pytest.fixture
def data_service(mock_client):
    """DataService with injected mock client."""
    service = DataService()
    service.client = mock_client
    service.index = "workflow-executions"
    return service


@pytest.mark.asyncio
async def test_search_success(data_service, mock_client):
    """Should return docs from successful search (non-async .json())."""
    mock_response = MagicMock()
    mock_response.json.return_value = {"hits": {"hits": [{"id": 1}]}}
    mock_client.post.return_value = mock_response

    result = await data_service.search(query={"foo": "bar"})

    mock_client.post.assert_called_once_with(
        "data/indices/workflows/search",
        data={"foo": "bar"},
    )
    assert result == [{"id": 1}]


@pytest.mark.asyncio
async def test_search_failure_logs_and_raises(data_service, mock_client, caplog):
    """Should log and raise if an exception is raised."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    mock_client.post.side_effect = Exception("Search backend down")

    with pytest.raises(Exception, match="Search backend down"):
        await data_service.search(query={})

    assert "DataService.search failed: Search backend down" in caplog.text


@pytest.mark.asyncio
async def test_update_document_success(data_service, mock_client):
    """Should call API client to update a document."""
    mock_response = AsyncMock()
    mock_client.put.return_value = mock_response

    result = await data_service.update_document("doc-1", {"key": "value"})

    mock_client.put.assert_called_once_with(
        "data/indices/workflows/doc-1",
        data={"key": "value"},
    )
    assert result == mock_response


@pytest.mark.asyncio
async def test_update_document_failure_logs_and_raises(
    data_service, mock_client, caplog
):
    """Should log and raise exception on failure."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    mock_client.put.side_effect = Exception("Write failed")

    with pytest.raises(Exception, match="Write failed"):
        await data_service.update_document("doc-2", {"field": "value"})

    assert "Failed to update document doc-2: Write failed" in caplog.text


@pytest.mark.asyncio
async def test_create_document_success(data_service, mock_client):
    """Should call API client to create a new document."""
    mock_response = AsyncMock()
    mock_client.post.return_value = mock_response

    body = {"workflow_id": "wf-123", "status": "success"}
    result = await data_service.create_document(body)

    mock_client.post.assert_called_once_with(
        f"data/indices/{data_service.index}",
        data={"document_body": body},
    )
    assert result == mock_response


@pytest.mark.asyncio
async def test_create_document_failure_logs_and_raises(
    data_service, mock_client, caplog
):
    """Should log and raise if creating a document fails."""
    caplog.set_level("ERROR", logger="service-ai-executor")
    mock_client.post.side_effect = Exception("Create failed")

    with pytest.raises(Exception, match="Create failed"):
        await data_service.create_document({"foo": "bar"})

    assert "Failed to create document in index" in caplog.text

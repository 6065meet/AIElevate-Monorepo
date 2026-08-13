"""Test suite for ToolsServiceClient in app/services/tools.py."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import HTTPStatusError, RequestError, TimeoutException

from app.services.tools import ToolsServiceClient, ToolsServiceUnavailable


@pytest.fixture
def mock_client():
    """Fixture to mock the APIClient for testing."""
    with patch("app.services.tools.APIClient") as mock_api:
        yield mock_api


@pytest.mark.asyncio
async def test_export_tools_success(mock_client):
    """Test that export_tools returns the expected tool definitions."""
    mock_instance = mock_client.return_value
    mock_instance.get = AsyncMock(
        return_value=MagicMock(status_code=200, json=lambda: {"tools": []})
    )

    client = ToolsServiceClient()
    client.client = mock_instance

    result = await client.export_tools()
    assert result == {"tools": []}
    mock_instance.get.assert_awaited_once_with("/api/v1/tools/export")


@pytest.mark.asyncio
async def test_request_handles_timeout(mock_client):
    """Test that _request handles timeout exceptions."""
    mock_instance = mock_client.return_value
    mock_instance.get = AsyncMock(side_effect=TimeoutException("timeout"))

    client = ToolsServiceClient()
    client.client = mock_instance

    with pytest.raises(ToolsServiceUnavailable) as exc:
        await client._request("get", "/api/v1/tools/export")

    assert "Failed to contact" in str(exc.value)


@pytest.mark.asyncio
async def test_request_handles_request_error(mock_client):
    """Test that _request handles request errors."""
    mock_instance = mock_client.return_value
    mock_instance.get = AsyncMock(side_effect=RequestError("request error"))

    client = ToolsServiceClient()
    client.client = mock_instance

    with pytest.raises(ToolsServiceUnavailable):
        await client._request("get", "/api/v1/tools/export")


@pytest.mark.asyncio
async def test_request_handles_http_error(mock_client):
    """Test that _request handles HTTP status errors."""
    mock_response = MagicMock()
    mock_response.text = "Not found"
    http_error = HTTPStatusError("bad response", request=None, response=mock_response)

    mock_instance = mock_client.return_value
    mock_instance.get = AsyncMock(side_effect=http_error)

    client = ToolsServiceClient()
    client.client = mock_instance

    with pytest.raises(HTTPStatusError):
        await client._request("get", "/api/v1/tools/export")


@pytest.mark.asyncio
async def test_close_calls_client_close(mock_client):
    """Test that close method calls the client's close method."""
    mock_instance = mock_client.return_value
    mock_instance.close = AsyncMock()

    client = ToolsServiceClient()
    client.client = mock_instance

    await client.close()
    mock_instance.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_export_tools_handles_http_status_error(mock_client, caplog):
    """Test that export_tools logs and returns fallback on HTTPStatusError."""
    mock_response = MagicMock()
    mock_response.text = "Not found"
    mock_response.status_code = 404
    http_error = HTTPStatusError("404", request=None, response=mock_response)

    mock_instance = mock_client.return_value
    mock_instance.get = AsyncMock(side_effect=http_error)

    client = ToolsServiceClient()
    client.client = mock_instance

    with caplog.at_level("ERROR"):
        result = await client.export_tools()

    assert result == {"tools": []}
    assert any("HTTP error when trying to export tools" in m for m in caplog.messages)


@pytest.mark.asyncio
async def test_export_tools_handles_request_error(mock_client):
    """Test that export_tools logs and returns fallback on RequestError."""
    mock_instance = mock_client.return_value
    mock_instance.get = AsyncMock(side_effect=RequestError("Connection error"))

    client = ToolsServiceClient()
    client.client = mock_instance

    with patch.object(client.logger, "error") as mock_log:
        result = await client.export_tools()

    assert result == {"tools": []}
    mock_log.assert_any_call("Tools service request failed: Connection error")


@pytest.mark.asyncio
async def test_export_tools_handles_generic_exception(mock_client, caplog):
    """Test that export_tools logs and returns fallback on unknown exceptions."""
    mock_instance = mock_client.return_value
    mock_instance.get = AsyncMock(side_effect=Exception("Unknown failure"))

    client = ToolsServiceClient()
    client.client = mock_instance

    with caplog.at_level("ERROR"):
        result = await client.export_tools()

    assert result == {"tools": []}
    assert any("Unexpected error while exporting tools" in m for m in caplog.messages)

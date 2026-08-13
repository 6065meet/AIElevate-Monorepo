"""Test cases for ConnectionsServiceClient."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from httpx import HTTPStatusError, RequestError, TimeoutException

from app.services.connections import ConnectionsServiceClient


@pytest.fixture
def client():
    """Fixture to create a mocked ConnectionsServiceClient."""
    with patch("app.services.connections.APIClient") as mock_api_client_cls:
        # Create a fully mocked API client instance
        mock_api = AsyncMock()
        mock_api_client_cls.return_value = mock_api
        service = ConnectionsServiceClient()
        # Replace the client with our mock
        service.client = mock_api
        yield service


@pytest.mark.asyncio
async def test_get_connection_success(client):
    """Test that get_connection returns the expected connection data."""
    # Mock the response data directly
    client.client.get.return_value = MagicMock(
        status_code=200,
        headers={"content-type": "application/json"},
        json=lambda: {"id": "123"},
    )

    result = await client.get_connection("123")
    assert result == {"id": "123"}
    client.client.get.assert_awaited_once_with("/api/v1/connections/123")


@pytest.mark.asyncio
async def test_list_connections_success(client):
    """Test that list_connections returns a list of connections."""
    client.client.get.return_value = MagicMock(
        status_code=200,
        headers={"content-type": "application/json"},
        json=lambda: [{"id": "123"}, {"id": "456"}],
    )

    result = await client.list_connections()
    assert isinstance(result, list)
    assert len(result) == 2
    client.client.get.assert_awaited_once_with("/api/v1/connections")


@pytest.mark.asyncio
async def test_update_connection_success(client):
    """Test that update_connection updates a connection and returns the updated data."""
    payload = {"active": True}

    client.client.patch.return_value = MagicMock(
        status_code=200,
        headers={"content-type": "application/json"},
        json=lambda: {"id": "123", "active": True},
    )

    result = await client.update_connection("123", payload)
    assert result == {"id": "123", "active": True}
    client.client.patch.assert_awaited_once_with(
        "/api/v1/connections/123", json=payload
    )


@pytest.mark.asyncio
async def test_timeout_error_raises_custom_exception(client):
    """Test that a timeout error raises HTTPException with 503 status."""
    client.client.get.side_effect = TimeoutException("timeout")

    with pytest.raises(HTTPException) as exc_info:
        await client.get_connection("fail")

    assert exc_info.value.status_code == 503
    assert "Connections service is currently unavailable" in exc_info.value.detail


@pytest.mark.asyncio
async def test_request_error_raises_custom_exception(client):
    """Test that a request error raises HTTPException with 503 status."""
    client.client.get.side_effect = RequestError("network")

    with pytest.raises(HTTPException) as exc_info:
        await client.get_connection("fail")

    assert exc_info.value.status_code == 503
    assert "Connections service is currently unavailable" in exc_info.value.detail


@pytest.mark.asyncio
async def test_http_status_error_is_propagated(client):
    """Test that HTTPStatusError is converted to appropriate HTTPException."""
    # Create a mock response with text
    mock_response = MagicMock()
    mock_response.status_code = 500
    mock_response.text = "Internal server error"

    error = HTTPStatusError("server error", request=MagicMock(), response=mock_response)
    client.client.get.side_effect = error

    with pytest.raises(HTTPException) as exc_info:
        await client.get_connection("fail")

    assert exc_info.value.status_code == 500
    assert "Connections service error: Internal server error" in exc_info.value.detail


@pytest.mark.asyncio
async def test_http_status_error_404(client):
    """Test that 404 HTTPStatusError is converted to 404 HTTPException."""
    mock_response = MagicMock()
    mock_response.status_code = 404
    mock_response.text = "Not found"

    error = HTTPStatusError("not found", request=MagicMock(), response=mock_response)
    client.client.get.side_effect = error

    with pytest.raises(HTTPException) as exc_info:
        await client.get_connection("nonexistent")

    assert exc_info.value.status_code == 404
    assert "Connection not found" in exc_info.value.detail


@pytest.mark.asyncio
async def test_http_status_error_503(client):
    """Test that 503 HTTPStatusError is converted to 503 HTTPException."""
    mock_response = MagicMock()
    mock_response.status_code = 503
    mock_response.text = "Service unavailable"

    error = HTTPStatusError(
        "service unavailable", request=MagicMock(), response=mock_response
    )
    client.client.get.side_effect = error

    with pytest.raises(HTTPException) as exc_info:
        await client.get_connection("unavailable")

    assert exc_info.value.status_code == 503
    assert "Connections service unavailable" in exc_info.value.detail


@pytest.mark.asyncio
async def test_close_delegates_to_api_client(client):
    """Test that close method calls the API client's close method."""
    await client.close()
    client.client.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_non_json_response_returns_text(client):
    """Test that non-JSON responses return text content."""
    # Create a mock response with async text method
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.headers = {"content-type": "text/plain"}
    mock_response.text = AsyncMock(return_value="plain text response")

    client.client.get.return_value = mock_response

    result = await client.get_connection("123")
    assert result == "plain text response"

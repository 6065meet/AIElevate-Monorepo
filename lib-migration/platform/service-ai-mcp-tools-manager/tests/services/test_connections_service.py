"""Test cases for ConnectionsServiceClient."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import HTTPStatusError, RequestError, Response, TimeoutException

from app.services.connections import (
    ConnectionsServiceClient,
    ConnectionsServiceUnavailable,
)


@pytest.fixture
def client():
    """Fixture to create a mocked ConnectionsServiceClient."""
    with patch("app.services.connections.APIClient") as mock_api_client_cls:
        mock_api = AsyncMock()
        mock_api_client_cls.return_value = mock_api
        service = ConnectionsServiceClient()
        service.client = mock_api  # Inject mock client
        yield service


@pytest.mark.asyncio
async def test_get_connection_success(client):
    """Test that get_connection returns the expected connection data."""
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json = lambda: {"id": "123"}

    client.client.get = AsyncMock(return_value=mock_response)

    result = await client.get_connection("123")
    assert result == {"id": "123"}
    client.client.get.assert_awaited_once_with("/api/v1/connections/123")


@pytest.mark.asyncio
async def test_list_connections_success(client):
    """Test that list_connections returns a list of connections."""
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json = lambda: [{"id": "123"}, {"id": "456"}]

    client.client.get = AsyncMock(return_value=mock_response)

    result = await client.list_connections()
    assert isinstance(result, list)
    assert len(result) == 2
    client.client.get.assert_awaited_once_with("/api/v1/connections")


@pytest.mark.asyncio
async def test_update_connection_success(client):
    """Test that update_connection updates a connection and returns the updated data."""
    payload = {"active": True}

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json = lambda: {"id": "123", "active": True}

    client.client.patch = AsyncMock(return_value=mock_response)

    result = await client.update_connection("123", payload)
    assert result == {"id": "123", "active": True}
    client.client.patch.assert_awaited_once_with(
        "/api/v1/connections/123", json=payload
    )


@pytest.mark.asyncio
async def test_timeout_error_raises_custom_exception(client):
    """Test that a timeout error raises ConnectionsServiceUnavailable."""
    client.client.get.side_effect = TimeoutException("timeout")

    with pytest.raises(ConnectionsServiceUnavailable) as exc:
        await client.get_connection("fail")

    assert "Failed to contact" in str(exc.value)


@pytest.mark.asyncio
async def test_request_error_raises_custom_exception(client):
    """Test that a request error raises ConnectionsServiceUnavailable."""
    client.client.get.side_effect = RequestError("network")

    with pytest.raises(ConnectionsServiceUnavailable):
        await client.get_connection("fail")


@pytest.mark.asyncio
async def test_http_status_error_is_propagated(client):
    """Test that HTTPStatusError is propagated as is."""
    response = Response(status_code=500, request=MagicMock())
    error = HTTPStatusError("server error", request=MagicMock(), response=response)
    client.client.get.side_effect = error

    with pytest.raises(HTTPStatusError):
        await client.get_connection("fail")


@pytest.mark.asyncio
async def test_close_delegates_to_api_client(client):
    """Test that close method calls the API client's close method."""
    await client.close()
    client.client.close.assert_awaited_once()

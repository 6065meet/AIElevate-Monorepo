import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import HTTPStatusError, Request, RequestError, Response, TimeoutException

from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient, 
    ConnectionsServiceUnavailable
)


@pytest.fixture
def mock_api_client():
    """Fixture to mock the APIClient."""
    with patch("library_ai_connections_client.connections_service_client.APIClient") as MockClient:
        instance = MockClient.return_value
        instance.get = AsyncMock()
        instance.patch = AsyncMock()
        instance.close = AsyncMock()
        yield instance


@pytest.fixture
def connections_service_client(mock_api_client):
    """Fixture to create a ConnectionsServiceClient with mocked dependencies."""
    client = ConnectionsServiceClient(base_url="https://connections.example.com")
    client.client = mock_api_client
    return client


def make_http_error(status: int = 500):
    """Create an HTTPStatusError with mocked request and response."""
    req = Request("GET", "http://mock")
    res = Response(status_code=status, request=req)
    return HTTPStatusError("error", request=req, response=res)


class TestConnectionsServiceClient:
    """Test suite for ConnectionsServiceClient."""

    @pytest.mark.asyncio
    async def test_init(self):
        """Test client initialization."""
        with patch("library_ai_connections_client.connections_service_client.APIClient") as MockClient:
            client = ConnectionsServiceClient(base_url="https://connections.example.com")
            MockClient.assert_called_once_with(base_url="https://connections.example.com")
            assert client.client is not None

    @pytest.mark.asyncio
    async def test_get_connection_success(self, connections_service_client):
        """Test successful retrieval of a connection."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"id": "conn1", "name": "Test Connection"})
        mock_response.status_code = 200
        connections_service_client.client.get.return_value = mock_response

        result = await connections_service_client.get_connection("conn1")
        
        assert result == {"id": "conn1", "name": "Test Connection"}
        connections_service_client.client.get.assert_awaited_once_with("/api/v1/connections/conn1")

    @pytest.mark.asyncio
    async def test_get_connection_timeout(self, connections_service_client):
        """Test timeout handling in get_connection."""
        connections_service_client.client.get.side_effect = TimeoutException("timeout")
        
        with pytest.raises(ConnectionsServiceUnavailable, match="Failed to contact /api/v1/connections/conn1"):
            await connections_service_client.get_connection("conn1")

    @pytest.mark.asyncio
    async def test_get_connection_http_error(self, connections_service_client):
        """Test HTTP error handling in get_connection."""
        connections_service_client.client.get.side_effect = make_http_error(404)
        
        with pytest.raises(HTTPStatusError):
            await connections_service_client.get_connection("conn1")

    @pytest.mark.asyncio
    async def test_list_connections_success(self, connections_service_client):
        """Test successful listing of connections."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value=[{"id": "conn1"}, {"id": "conn2"}])
        connections_service_client.client.get.return_value = mock_response

        result = await connections_service_client.list_connections()
        
        assert result == [{"id": "conn1"}, {"id": "conn2"}]
        connections_service_client.client.get.assert_awaited_once_with("/api/v1/connections")

    @pytest.mark.asyncio
    async def test_list_connections_request_error(self, connections_service_client):
        """Test error handling in list_connections."""
        connections_service_client.client.get.side_effect = RequestError("connection failed")
        
        with pytest.raises(ConnectionsServiceUnavailable):
            await connections_service_client.list_connections()

    @pytest.mark.asyncio
    async def test_update_connection_success(self, connections_service_client):
        """Test successful connection update."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"id": "conn1", "updated": True})
        connections_service_client.client.patch.return_value = mock_response

        payload = {"name": "Updated Connection"}
        result = await connections_service_client.update_connection("conn1", payload)
        
        assert result == {"id": "conn1", "updated": True}
        connections_service_client.client.patch.assert_awaited_once_with(
            "/api/v1/connections/conn1",
            json=payload
        )

    @pytest.mark.asyncio
    async def test_close(self, connections_service_client):
        """Test client close method."""
        await connections_service_client.close()
        connections_service_client.client.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_logging_on_success(self, connections_service_client):
        """Test logging on successful request."""
        mock_response = AsyncMock()
        mock_response.status_code = 200
        mock_response.json = MagicMock(return_value={"success": True})
        connections_service_client.client.get.return_value = mock_response

        with patch.object(connections_service_client.logger, 'debug') as mock_debug:
            await connections_service_client.list_connections()
            
            # Check that debug logs were called
            assert mock_debug.call_count >= 2

    @pytest.mark.asyncio
    async def test_logging_on_error(self, connections_service_client):
        """Test logging on error."""
        connections_service_client.client.get.side_effect = TimeoutException("timeout")

        with patch.object(connections_service_client.logger, 'error') as mock_error:
            with pytest.raises(ConnectionsServiceUnavailable):
                await connections_service_client.list_connections()
            
            mock_error.assert_called_once()
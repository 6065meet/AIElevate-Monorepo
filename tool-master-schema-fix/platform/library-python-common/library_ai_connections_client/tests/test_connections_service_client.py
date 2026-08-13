import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import HTTPStatusError, Request, RequestError, Response, TimeoutException

from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
    ConnectionsServiceUnavailable,
)


@pytest.fixture
def mock_api_client():
    """Fixture to mock the APIClient."""
    with patch(
        "library_ai_connections_client.connections_service_client.APIClient"
    ) as MockClient:
        instance = MockClient.return_value
        instance.get = AsyncMock()
        instance.put = AsyncMock()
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
        with patch(
            "library_ai_connections_client.connections_service_client.APIClient"
        ) as MockClient:
            client = ConnectionsServiceClient(
                base_url="https://connections.example.com"
            )
            MockClient.assert_called_once_with(
                base_url="https://connections.example.com"
            )
            assert client.client is not None

    @pytest.mark.asyncio
    async def test_get_connection_success(self, connections_service_client):
        """Test successful retrieval of a connection."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(
            return_value={"id": "conn1", "name": "Test Connection"}
        )
        mock_response.status_code = 200
        connections_service_client.client.get.return_value = mock_response

        result = await connections_service_client.get_connection("conn1")

        assert result == {"id": "conn1", "name": "Test Connection"}
        connections_service_client.client.get.assert_awaited_once_with(
            "/api/v1/connections/conn1"
        )

    @pytest.mark.asyncio
    async def test_get_connection_timeout(self, connections_service_client):
        """Test timeout handling in get_connection."""
        connections_service_client.client.get.side_effect = TimeoutException("timeout")

        with pytest.raises(
            ConnectionsServiceUnavailable,
            match="Failed to contact /api/v1/connections/conn1",
        ):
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
        connections_service_client.client.get.assert_awaited_once_with(
            "/api/v1/connections"
        )

    @pytest.mark.asyncio
    async def test_list_connections_with_paging_params(
        self, connections_service_client
    ):
        """List parameters are forwarded to the connections endpoint."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"connections": []})
        connections_service_client.client.get.return_value = mock_response

        result = await connections_service_client.list_connections(
            page=2,
            page_size=25,
            sort_by="name",
            sort_direction="asc",
            size=50,
        )

        assert result == {"connections": []}
        connections_service_client.client.get.assert_awaited_once_with(
            "/api/v1/connections",
            params={
                "page": 2,
                "page_size": 25,
                "sort_by": "name",
                "sort_direction": "asc",
                "size": 50,
            },
        )

    @pytest.mark.asyncio
    async def test_list_connections_request_error(self, connections_service_client):
        """Test error handling in list_connections."""
        connections_service_client.client.get.side_effect = RequestError(
            "connection failed"
        )

        with pytest.raises(ConnectionsServiceUnavailable):
            await connections_service_client.list_connections()

    @pytest.mark.asyncio
    async def test_update_connection_success(self, connections_service_client):
        """Test successful connection update."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"id": "conn1", "updated": True})
        connections_service_client.client.put.return_value = mock_response

        payload = {"name": "Updated Connection"}
        result = await connections_service_client.update_connection("conn1", payload)

        assert result == {"id": "conn1", "updated": True}
        connections_service_client.client.put.assert_awaited_once_with(
            "/api/v1/connections/conn1", data=payload
        )

    @pytest.mark.asyncio
    async def test_update_last_processed_at_success(self, connections_service_client):
        """Test successful connection watermark update."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"id": "conn1", "updated": True})
        connections_service_client.client.patch.return_value = mock_response

        result = await connections_service_client.update_last_processed_at(
            "conn1",
            "2026-07-08T14:30:00Z",
        )

        assert result == {"id": "conn1", "updated": True}
        connections_service_client.client.patch.assert_awaited_once_with(
            "/api/v1/connections/conn1/last-processed-at",
            data={"last_processed_at": "2026-07-08T14:30:00Z"},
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

        with patch.object(connections_service_client.logger, "debug") as mock_debug:
            await connections_service_client.list_connections()

            # Check that debug logs were called
            assert mock_debug.call_count >= 2

    @pytest.mark.asyncio
    async def test_logging_on_error(self, connections_service_client):
        """Test logging on error."""
        connections_service_client.client.get.side_effect = TimeoutException("timeout")

        with patch.object(connections_service_client.logger, "error") as mock_error:
            with pytest.raises(ConnectionsServiceUnavailable):
                await connections_service_client.list_connections()

            mock_error.assert_called_once()

    # New tests for test_connection method
    @pytest.mark.asyncio
    async def test_test_connection_success(self, connections_service_client):
        """Test successful connection test."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(
            return_value={"status": "success", "message": "Connection successful"}
        )
        mock_response.status_code = 200
        connections_service_client.client.get.return_value = mock_response

        result = await connections_service_client.test_connection("org123", "conn456")

        assert result == {"status": "success", "message": "Connection successful"}
        connections_service_client.client.get.assert_awaited_once_with(
            "/api/v1/test-connection/org123/conn456", timeout=10
        )

    @pytest.mark.asyncio
    async def test_test_connection_with_different_status_codes(
        self, connections_service_client
    ):
        """Test connection test with various HTTP status codes."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"error": "Connection failed"})
        mock_response.status_code = 400
        connections_service_client.client.get.return_value = mock_response

        result = await connections_service_client.test_connection("org123", "conn456")

        # Should still return the response even with non-200 status
        assert result == {"error": "Connection failed"}
        connections_service_client.client.get.assert_awaited_once_with(
            "/api/v1/test-connection/org123/conn456", timeout=10
        )

    @pytest.mark.asyncio
    async def test_test_connection_timeout(self, connections_service_client):
        """Test timeout handling in test_connection."""
        connections_service_client.client.get.side_effect = TimeoutException("timeout")

        with pytest.raises(
            ConnectionsServiceUnavailable,
            match="Failed to contact /api/v1/test-connection/org123/conn456",
        ):
            await connections_service_client.test_connection("org123", "conn456")

    @pytest.mark.asyncio
    async def test_test_connection_http_error(self, connections_service_client):
        """Test HTTP error handling in test_connection."""
        connections_service_client.client.get.side_effect = make_http_error(500)

        with pytest.raises(HTTPStatusError):
            await connections_service_client.test_connection("org123", "conn456")

    @pytest.mark.asyncio
    async def test_test_connection_request_error(self, connections_service_client):
        """Test request error handling in test_connection."""
        connections_service_client.client.get.side_effect = RequestError(
            "connection failed"
        )

        with pytest.raises(ConnectionsServiceUnavailable):
            await connections_service_client.test_connection("org123", "conn456")

    @pytest.mark.asyncio
    async def test_test_connection_logging(self, connections_service_client):
        """Test logging in test_connection method."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"status": "success"})
        mock_response.status_code = 200
        connections_service_client.client.get.return_value = mock_response

        with patch.object(connections_service_client.logger, "debug") as mock_debug:
            await connections_service_client.test_connection("org123", "conn456")

            # Verify debug logs were called for the request
            assert mock_debug.call_count >= 2

            # Check that the endpoint was logged - look for the call in any of the debug calls
            expected_log = (
                "GET /api/v1/test-connection/org123/conn456 | "
                "Payload: {'timeout': 10}"
            )
            debug_calls = [
                call[0][0] if call[0] else str(call)
                for call in mock_debug.call_args_list
            ]
            assert any(
                expected_log in str(call) for call in debug_calls
            ), f"Expected log '{expected_log}' not found in debug calls: {debug_calls}"

    @pytest.mark.asyncio
    async def test_test_connection_error_logging(self, connections_service_client):
        """Test error logging in test_connection method."""
        connections_service_client.client.get.side_effect = TimeoutException("timeout")

        with patch.object(connections_service_client.logger, "error") as mock_error:
            with pytest.raises(ConnectionsServiceUnavailable):
                await connections_service_client.test_connection("org123", "conn456")

            mock_error.assert_called_once()
            error_message = mock_error.call_args[0][0]
            assert "Connections service request failed" in error_message

    @pytest.mark.asyncio
    async def test_test_connection_with_special_characters(
        self, connections_service_client
    ):
        """Test test_connection with special characters in org_id and connection_id."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"status": "success"})
        mock_response.status_code = 200
        connections_service_client.client.get.return_value = mock_response

        # Test with IDs that might have special characters
        await connections_service_client.test_connection("org-123_abc", "conn-456_def")

        connections_service_client.client.get.assert_awaited_once_with(
            "/api/v1/test-connection/org-123_abc/conn-456_def", timeout=10
        )

    @pytest.mark.asyncio
    async def test_test_connection_empty_response(self, connections_service_client):
        """Test test_connection with empty response body."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={})  # Empty response
        mock_response.status_code = 200
        connections_service_client.client.get.return_value = mock_response

        result = await connections_service_client.test_connection("org123", "conn456")

        assert result == {}
        connections_service_client.client.get.assert_awaited_once_with(
            "/api/v1/test-connection/org123/conn456", timeout=10
        )

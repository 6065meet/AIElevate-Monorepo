"""Tests for the ProxyHandler utility class with explicit line coverage."""

import json
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from fastapi import HTTPException, Request

from app.utils.proxy_handler import ProxyHandler


@pytest.fixture
def proxy_handler():
    """Create a standard ProxyHandler instance for testing."""
    return ProxyHandler(service_url="https://example.com", timeout=5)


class TestProxyHandler:
    """Test suite for the ProxyHandler class."""

    def test_init(self):
        """Test initialization with different parameters."""
        handler = ProxyHandler(service_url="https://test.com", timeout=15)
        assert handler.service_url == "https://test.com"
        assert handler.timeout == 15
        assert handler.client is not None

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_success_path_line_by_line(self, mock_logger, proxy_handler):
        """Test every line in the success path explicitly."""
        test_response = MagicMock()
        test_response.status_code = 200
        test_response.content = b'{"result": "success"}'
        test_response.headers = {"Content-Type": "application/json"}

        # Mock the client's get method
        proxy_handler.client.get = AsyncMock(return_value=test_response)

        # Track calls
        mock_logger.info = MagicMock()

        response = await proxy_handler.handle_http_request(
            method="GET",
            url="https://example.com/test",
            headers={"X-Test": "test"},
        )

        # Verify the get method was called with the correct path and timeout
        proxy_handler.client.get.assert_called_once_with(
            endpoint="/test",
            headers={"X-Test": "test"},
            raise_for_status=False,
            timeout=0.005  # 5ms converted to seconds
        )

        mock_logger.info.assert_any_call(
            "Making request to https://example.com/test with method GET"
        )
        mock_logger.info.assert_any_call("Response from https://example.com/test: 200")
        assert response.status_code == 200
        assert response.body == b'{"result": "success"}'

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_post_request_with_json_content(self, mock_logger, proxy_handler):
        """Test POST request with JSON content body."""
        test_response = MagicMock()
        test_response.status_code = 201
        test_response.content = b'{"id": 123}'
        test_response.headers = {"Content-Type": "application/json"}

        # Mock the client's post method
        proxy_handler.client.post = AsyncMock(return_value=test_response)

        # Use lowercase content-type to match the actual implementation's case handling
        response = await proxy_handler.handle_http_request(
            method="POST",
            url="https://example.com/create",
            headers={"content-type": "application/json"},  # Use lowercase
            content=b'{"name": "test"}'
        )

        proxy_handler.client.post.assert_called_once_with(
            endpoint="/create",
            headers={"content-type": "application/json"},
            data={"name": "test"},  # Should be parsed JSON, not raw bytes
            raise_for_status=False,
            timeout=0.005
        )
        assert response.status_code == 201

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_post_request_with_non_json_content(self, mock_logger, proxy_handler):
        """Test POST request with non-JSON content using _request method."""
        test_response = MagicMock()
        test_response.status_code = 201
        test_response.content = b'response'
        test_response.headers = {}

        # Mock the _request method for non-JSON content
        proxy_handler.client._request = AsyncMock(return_value=test_response)

        response = await proxy_handler.handle_http_request(
            method="POST",
            url="https://example.com/upload",
            headers={"content-type": "application/octet-stream"},
            content=b'binary data'
        )

        proxy_handler.client._request.assert_called_once_with(
            method="POST",
            endpoint="/upload",
            data=b'binary data',
            headers={"content-type": "application/octet-stream"},
            raise_for_status=False,
            timeout=0.005
        )
        assert response.status_code == 201

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_http_status_error_line_by_line(self, mock_logger, proxy_handler):
        """Test HTTPStatusError block explicitly."""
        mock_logger.error = MagicMock()

        # Create a real HTTPStatusError
        error_response = httpx.Response(
            status_code=404,
            content=b'{"error": "Not Found"}',
            request=httpx.Request("GET", "https://example.com/not-found"),
        )
        http_err = httpx.HTTPStatusError(
            "404 Not Found", request=error_response.request, response=error_response
        )

        # Mock the client to raise the exception
        proxy_handler.client.get = AsyncMock(side_effect=http_err)

        with pytest.raises(HTTPException) as exc_info:
            await proxy_handler.handle_http_request(
                method="GET",
                url="https://example.com/not-found",
            )

        mock_logger.error.assert_called_once()
        assert exc_info.value.status_code == 404
        assert "Upstream error" in exc_info.value.detail

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_request_error_line_by_line(self, mock_logger, proxy_handler):
        """Test RequestError block explicitly."""
        mock_logger.error = MagicMock()

        req_err = httpx.RequestError(
            "Connection failed",
            request=httpx.Request("GET", "https://example.com/timeout"),
        )

        # Mock the client to raise the exception
        proxy_handler.client.get = AsyncMock(side_effect=req_err)

        with pytest.raises(HTTPException) as exc_info:
            await proxy_handler.handle_http_request(
                method="GET",
                url="https://example.com/timeout",
            )

        mock_logger.error.assert_called_once()
        assert exc_info.value.status_code == 502
        assert "Bad gateway" in exc_info.value.detail

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_general_exception_line_by_line(self, mock_logger, proxy_handler):
        """Test general Exception block explicitly."""
        mock_logger.error = MagicMock()

        # Mock the client to raise a general exception
        proxy_handler.client.get = AsyncMock(
            side_effect=ValueError("Something went wrong")
        )

        with pytest.raises(HTTPException) as exc_info:
            await proxy_handler.handle_http_request(
                method="GET",
                url="https://example.com/error",
            )

        mock_logger.error.assert_called_once()
        assert exc_info.value.status_code == 500
        assert exc_info.value.detail == "Internal server error"

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_forward_request_get(self, mock_logger, proxy_handler):
        """Test forward_request for GET method."""
        mock_logger.info = MagicMock()

        # Mock request
        mock_request = MagicMock(spec=Request)
        mock_request.method = "GET"
        mock_request.headers = {"Authorization": "Bearer token", "Host": "localhost"}
        mock_request.query_params = {"param": "value"}
        
        # Mock response from handle_http_request
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.content = b'{"result": "success"}'
        mock_response.headers = {"Content-Type": "application/json"}

        # Mock handle_http_request to return our mock response
        proxy_handler.handle_http_request = AsyncMock(return_value=mock_response)

        response = await proxy_handler.forward_request(mock_request, "/test-endpoint")

        # Verify handle_http_request was called with correct arguments
        proxy_handler.handle_http_request.assert_called_once_with(
            method="GET",
            url="https://example.com/test-endpoint",
            headers={"Authorization": "Bearer token"},  # Host should be filtered out
            params={"param": "value"}
        )
        assert response == mock_response

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_forward_request_post(self, mock_logger, proxy_handler):
        """Test forward_request for POST method with body."""
        mock_logger.info = MagicMock()

        # Mock request
        mock_request = MagicMock(spec=Request)
        mock_request.method = "POST"
        mock_request.headers = {
            "Content-Type": "application/json", 
            "Host": "localhost", 
            "Content-Length": "100"
        }
        mock_request.body = AsyncMock(return_value=b'{"data": "test"}')
        mock_request.query_params = {}
        
        # Mock response from handle_http_request
        mock_response = MagicMock()
        mock_response.status_code = 201
        mock_response.content = b'{"id": 123}'
        mock_response.headers = {"Content-Type": "application/json"}

        # Mock handle_http_request to return our mock response
        proxy_handler.handle_http_request = AsyncMock(return_value=mock_response)

        response = await proxy_handler.forward_request(mock_request, "/create")

        # Verify handle_http_request was called with correct arguments
        proxy_handler.handle_http_request.assert_called_once()
        
        # Get the actual call arguments
        call_args = proxy_handler.handle_http_request.call_args
        call_kwargs = call_args.kwargs
        
        # Check each argument individually
        assert call_kwargs['method'] == "POST"
        assert call_kwargs['url'] == "https://example.com/create"
        # Headers should have filtered out Host and Content-Length
        assert call_kwargs['headers'] == {"Content-Type": "application/json"}
        assert call_kwargs['content'] == b'{"data": "test"}'
        
        assert response == mock_response

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_service_openapi_success(self, mock_logger, proxy_handler):
        """Test service_openapi success case."""
        mock_logger.info = MagicMock()

        # Mock the client's get method to return a successful response
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "openapi": "3.0.0", 
            "info": {"title": "Test API"}
        }
        proxy_handler.client.get = AsyncMock(return_value=mock_response)

        response = await proxy_handler.service_openapi()

        proxy_handler.client.get.assert_called_once_with("/openapi.json")
        mock_logger.info.assert_any_call(
            "Fetching OpenAPI schema from https://example.com"
        )
        mock_logger.info.assert_any_call(
            "Successfully fetched OpenAPI schema from https://example.com"
        )
        assert response.status_code == 200
        assert json.loads(response.body) == {
            "openapi": "3.0.0", 
            "info": {"title": "Test API"}
        }

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_service_openapi_non_200(self, mock_logger, proxy_handler):
        """Test service_openapi with non-200 response."""
        mock_logger.info = MagicMock()
        mock_logger.warning = MagicMock()

        # Mock the client's get method to return a 404 response
        mock_response = MagicMock()
        mock_response.status_code = 404
        proxy_handler.client.get = AsyncMock(return_value=mock_response)

        response = await proxy_handler.service_openapi()

        proxy_handler.client.get.assert_called_once_with("/openapi.json")
        mock_logger.warning.assert_called_once_with(
            "Non-200 status code (404) from https://example.com"
        )
        # Should return fallback schema
        assert response.status_code == 200
        schema = json.loads(response.body)
        assert schema["openapi"] == "3.0.2"
        assert "Service schema unavailable" in schema["info"]["description"]

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_service_openapi_json_parse_error(self, mock_logger, proxy_handler):
        """Test service_openapi with JSON parsing error."""
        mock_logger.info = MagicMock()
        mock_logger.error = MagicMock()

        # Mock the client's get method to return a successful response 
        # but JSON parsing fails
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.side_effect = ValueError("Invalid JSON")
        proxy_handler.client.get = AsyncMock(return_value=mock_response)

        response = await proxy_handler.service_openapi()

        proxy_handler.client.get.assert_called_once_with("/openapi.json")
        mock_logger.error.assert_called_once_with(
            "Error parsing JSON from https://example.com: Invalid JSON"
        )
        # Should return fallback schema
        assert response.status_code == 200
        schema = json.loads(response.body)
        assert schema["openapi"] == "3.0.2"

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_service_openapi_exception(self, mock_logger, proxy_handler):
        """Test service_openapi when client.get raises an exception."""
        mock_logger.info = MagicMock()
        mock_logger.error = MagicMock()

        # Mock the client's get method to raise an exception
        proxy_handler.client.get = AsyncMock(side_effect=Exception("Network error"))

        response = await proxy_handler.service_openapi()

        proxy_handler.client.get.assert_called_once_with("/openapi.json")
        mock_logger.error.assert_called_once_with(
            "Error fetching schema from https://example.com: Network error"
        )
        # Should return fallback schema
        assert response.status_code == 200
        schema = json.loads(response.body)
        assert schema["openapi"] == "3.0.2"

    @pytest.mark.asyncio
    async def test_handle_http_request_with_params(self, proxy_handler):
        """Test handle_http_request with query parameters."""
        test_response = MagicMock()
        test_response.status_code = 200
        test_response.content = b'{"result": "success"}'
        test_response.headers = {}

        # Mock the client's get method
        proxy_handler.client.get = AsyncMock(return_value=test_response)

        response = await proxy_handler.handle_http_request(
            method="GET",
            url="https://example.com/search",
            params={"q": "test", "page": "1"}
        )

        proxy_handler.client.get.assert_called_once_with(
            endpoint="/search",
            headers={},
            params={"q": "test", "page": "1"},
            raise_for_status=False,
            timeout=0.005
        )
        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_handle_http_request_put_with_data(self, proxy_handler):
        """Test handle_http_request for PUT method with data."""
        test_response = MagicMock()
        test_response.status_code = 200
        test_response.content = b'{"updated": true}'
        test_response.headers = {}

        # Mock the client's put method
        proxy_handler.client.put = AsyncMock(return_value=test_response)

        # Use lowercase content-type to match actual implementation
        response = await proxy_handler.handle_http_request(
            method="PUT",
            url="https://example.com/update/123",
            headers={"content-type": "application/json"},  # Use lowercase
            content=b'{"name": "updated"}'
        )

        proxy_handler.client.put.assert_called_once_with(
            endpoint="/update/123",
            headers={"content-type": "application/json"},
            data={"name": "updated"},
            raise_for_status=False,
            timeout=0.005
        )
        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_handle_http_request_delete(self, proxy_handler):
        """Test handle_http_request for DELETE method."""
        test_response = MagicMock()
        test_response.status_code = 204
        test_response.content = b''
        test_response.headers = {}

        # Mock the client's delete method
        proxy_handler.client.delete = AsyncMock(return_value=test_response)

        response = await proxy_handler.handle_http_request(
            method="DELETE",
            url="https://example.com/delete/123",
            headers={"Authorization": "Bearer token"}
        )

        proxy_handler.client.delete.assert_called_once_with(
            endpoint="/delete/123",
            headers={"Authorization": "Bearer token"},
            raise_for_status=False,
            timeout=0.005
        )
        assert response.status_code == 204
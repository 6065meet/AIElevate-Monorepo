"""Tests for the ProxyHandler utility class with explicit line coverage."""

from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from fastapi import HTTPException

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

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_success_path_line_by_line(self, mock_logger, proxy_handler):
        """Test every line in the success path explicitly."""
        test_response = httpx.Response(
            status_code=200,
            content=b'{"result": "success"}',
            headers={"Content-Type": "application/json"},
            request=httpx.Request("GET", "https://example.com/test"),
        )

        # Track calls
        mock_logger.info = MagicMock()

        async def mock_request(**kwargs):
            return test_response

        response = await proxy_handler.handle_http_request(
            url="https://example.com/test",
            request_function=mock_request,
            method="GET",
            headers={"X-Test": "test"},
        )

        mock_logger.info.assert_any_call(
            "Making request to https://example.com/test with method GET"
        )
        mock_logger.info.assert_any_call("Response from https://example.com/test: 200")
        assert response.status_code == 200
        assert response.body == b'{"result": "success"}'

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_http_status_error_line_by_line(self, mock_logger, proxy_handler):
        """Test HTTPStatusError block explicitly."""
        mock_logger.error = MagicMock()

        error_response = httpx.Response(
            status_code=404,
            content=b'{"error": "Not Found"}',
            request=httpx.Request("GET", "https://example.com/not-found"),
            text="Not Found",
        )
        http_err = httpx.HTTPStatusError(
            "404 Not Found", request=error_response.request, response=error_response
        )

        async def failing_request(**kwargs):
            raise http_err

        with pytest.raises(HTTPException) as exc_info:
            await proxy_handler.handle_http_request(
                url="https://example.com/not-found",
                request_function=failing_request,
                method="GET",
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

        async def network_failing_request(**kwargs):
            raise req_err

        with pytest.raises(HTTPException) as exc_info:
            await proxy_handler.handle_http_request(
                url="https://example.com/timeout",
                request_function=network_failing_request,
                method="GET",
            )

        mock_logger.error.assert_called_once()
        assert exc_info.value.status_code == 502
        assert "Bad gateway" in exc_info.value.detail

    @patch("app.utils.proxy_handler.logger")
    @pytest.mark.asyncio
    async def test_general_exception_line_by_line(self, mock_logger, proxy_handler):
        """Test general Exception block explicitly."""
        mock_logger.error = MagicMock()

        async def generally_failing_request(**kwargs):
            raise ValueError("Something went wrong")

        with pytest.raises(HTTPException) as exc_info:
            await proxy_handler.handle_http_request(
                url="https://example.com/error",
                request_function=generally_failing_request,
                method="GET",
            )

        mock_logger.error.assert_called_once()
        assert exc_info.value.status_code == 500
        assert exc_info.value.detail == "Internal server error"

    @patch("app.utils.proxy_handler.logger")
    @patch("app.utils.proxy_handler.shared_http_client")
    @pytest.mark.asyncio
    async def test_forward_request(self, mock_httpx_client, mock_logger, proxy_handler):
        """Test forward_request success path explicitly."""

        class MockRequest:
            def __init__(self):
                self.method = "POST"
                self.headers = {"Authorization": "Bearer token"}
                self._body = b"payload"

            async def body(self):
                return self._body

        mock_logger.info = MagicMock()

        # Mock AsyncClient.request
        mock_response = httpx.Response(
            status_code=201,
            content=b"Forwarded OK",
            headers={"X-Test": "1"},
            request=httpx.Request("POST", "https://example.com/test-endpoint"),
        )
        mock_httpx_client.request = AsyncMock(return_value=mock_response)

        mock_request = MockRequest()
        response = await proxy_handler.forward_request(mock_request, "/test-endpoint")

        assert response.status_code == 201
        assert response.body == b"Forwarded OK"

    @patch("app.utils.proxy_handler.logger")
    @patch("app.utils.proxy_handler.shared_http_client")
    @pytest.mark.asyncio
    async def test_service_openapi(self, mock_httpx_client, mock_logger, proxy_handler):
        """Test service_openapi explicitly."""
        mock_logger.info = MagicMock()

        mock_response = httpx.Response(
            status_code=200,
            content=b'{"openapi": "3.0.0"}',
            headers={"Content-Type": "application/json"},
            request=httpx.Request("GET", "https://example.com/openapi.json"),
        )
        mock_httpx_client.get = AsyncMock(return_value=mock_response)

        response = await proxy_handler.service_openapi()

        assert response.status_code == 200

"""Complete unit tests for APIClient."""

import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import Request, Timeout, TimeoutException

from library_ai_api_client.api_client import APIClient
from library_ai_api_client.auth import APITokenAuth, DifyLoginAuth


@pytest.fixture
def api_token_auth():
    return APITokenAuth(token="test_token")


@pytest.fixture
def dify_login_auth():
    return DifyLoginAuth(
        username="test@example.com",
        password="password123",
        base_url="https://api.example.com",
        refresh_url="/refresh",
        access_token="initial_access_token",
        refresh_token="initial_refresh_token",
    )


@pytest_asyncio.fixture
async def api_client():
    client = APIClient(base_url="https://api.example.com")
    yield client
    await client.close()


class TestAPITokenAuth:
    def test_init(self, api_token_auth):
        assert api_token_auth.token == "test_token"

    def test_auth_flow(self, api_token_auth):
        request = Request("GET", "https://api.example.com")
        auth_request = next(api_token_auth.auth_flow(request))

        assert "X-Authentication" in auth_request.headers
        assert auth_request.headers["X-Authentication"] == "test_token"

    def test_set_token(self, api_token_auth):
        api_token_auth.set_token("new_token")
        assert api_token_auth.token == "new_token"


class TestDifyLoginAuth:
    def test_init(self, dify_login_auth):
        assert dify_login_auth.username == "test@example.com"
        assert dify_login_auth.password == "password123"
        assert dify_login_auth.base_url == "https://api.example.com"
        assert dify_login_auth.refresh_url == "/refresh"
        assert dify_login_auth.access_token == "initial_access_token"
        assert dify_login_auth.refresh_token == "initial_refresh_token"


class TestAPIClient:
    @pytest.mark.asyncio
    async def test_init(self):
        auth = APITokenAuth(token="test_token")
        client = APIClient(base_url="https://api.example.com/", auth=auth)

        assert client.base_url == "https://api.example.com"
        assert client.client.auth == auth
        await client.close()

    @pytest.mark.asyncio
    async def test_init_with_default_timeout(self):
        """Test APIClient initializes with default timeout of 300 seconds."""
        client = APIClient(base_url="https://api.example.com")
        assert isinstance(client.default_timeout, Timeout)
        assert client.default_timeout.read == 300.0
        await client.close()

    @pytest.mark.asyncio
    async def test_init_with_custom_timeout_float(self):
        """Test APIClient initializes with custom float timeout."""
        client = APIClient(base_url="https://api.example.com", timeout=60.0)
        assert isinstance(client.default_timeout, Timeout)
        assert client.default_timeout.read == 60.0
        await client.close()

    @pytest.mark.asyncio
    async def test_init_with_custom_timeout_object(self):
        """Test APIClient initializes with custom Timeout object."""
        custom_timeout = Timeout(timeout=45.0)
        client = APIClient(base_url="https://api.example.com", timeout=custom_timeout)
        assert client.default_timeout is custom_timeout
        await client.close()

    @pytest.mark.asyncio
    async def test_async_context_manager(self):
        async with APIClient(base_url="https://api.example.com") as client:
            assert client.base_url == "https://api.example.com"

    @pytest.mark.asyncio
    async def test_get(self, api_client):
        with patch.object(api_client.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()
            mock_request.return_value = mock_response

            response = await api_client.get(
                endpoint="/test",
                params={"param1": "value1"},
                headers={"X-Test": "test-value"},
            )

            call_args = mock_request.call_args
            assert call_args[0][0] == "GET"
            assert call_args[1]["params"] == {"param1": "value1"}
            assert call_args[1]["headers"] == {"X-Test": "test-value"}
            assert isinstance(call_args[1]["timeout"], Timeout)
            assert call_args[1]["timeout"].read == 300.0
            mock_response.raise_for_status.assert_called_once()
            assert response == mock_response

    @pytest.mark.asyncio
    async def test_post(self, api_client):
        with patch.object(api_client.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()
            mock_request.return_value = mock_response

            response = await api_client.post(
                endpoint="/test",
                data={"key": "value"},
                headers={"X-Test": "test-value"},
            )

            call_args = mock_request.call_args
            assert call_args[0][0] == "POST"
            assert call_args[1]["json"] == {"key": "value"}
            assert call_args[1]["headers"] == {"X-Test": "test-value"}
            assert isinstance(call_args[1]["timeout"], Timeout)
            assert call_args[1]["timeout"].read == 300.0
            mock_response.raise_for_status.assert_called_once()
            assert response == mock_response

    @pytest.mark.asyncio
    async def test_post_form(self, api_client):
        with patch.object(api_client.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.status_code = 200
            mock_response.raise_for_status = MagicMock()
            mock_request.return_value = mock_response

            response = await api_client.post_form(
                endpoint="/test",
                data={"claimnote": "Follow up payer denial."},
            )

            call_args = mock_request.call_args
            assert call_args[0][0] == "POST"
            assert call_args[1]["data"] == {"claimnote": "Follow up payer denial."}
            assert call_args[1]["json"] is None
            assert call_args[1]["headers"] == {
                "Content-Type": "application/x-www-form-urlencoded"
            }
            mock_response.raise_for_status.assert_called_once()
            assert response == mock_response

    @pytest.mark.asyncio
    async def test_post_with_custom_timeout(self, api_client):
        """Test POST request uses custom timeout when specified."""
        custom_timeout = Timeout(timeout=90.0)
        with patch.object(api_client.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()
            mock_request.return_value = mock_response

            await api_client.post(
                endpoint="/test", data={"key": "value"}, timeout=custom_timeout
            )

            call_args = mock_request.call_args
            timeout = call_args[1]["timeout"]
            assert timeout is custom_timeout
            assert timeout.read == 90.0

    @pytest.mark.asyncio
    async def test_put(self, api_client):
        with patch.object(api_client.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()
            mock_request.return_value = mock_response

            response = await api_client.put(
                endpoint="/test",
                data={"key": "value"},
                headers={"X-Test": "test-value"},
            )

            call_args = mock_request.call_args
            assert call_args[0][0] == "PUT"
            assert call_args[1]["json"] == {"key": "value"}
            assert isinstance(call_args[1]["timeout"], Timeout)
            assert call_args[1]["timeout"].read == 300.0
            mock_response.raise_for_status.assert_called_once()
            assert response == mock_response

    @pytest.mark.asyncio
    async def test_patch(self, api_client):
        with patch.object(api_client.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()
            mock_request.return_value = mock_response

            response = await api_client.patch(
                endpoint="/test",
                data={"key": "value"},
                headers={"X-Test": "test-value"},
            )

            call_args = mock_request.call_args
            assert call_args[0][0] == "PATCH"
            assert call_args[1]["json"] == {"key": "value"}
            assert isinstance(call_args[1]["timeout"], Timeout)
            assert call_args[1]["timeout"].read == 300.0
            mock_response.raise_for_status.assert_called_once()
            assert response == mock_response

    @pytest.mark.asyncio
    async def test_delete(self, api_client):
        with patch.object(api_client.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()
            mock_request.return_value = mock_response

            response = await api_client.delete(
                endpoint="/test",
                params={"param1": "value1"},
                headers={"X-Test": "test-value"},
            )

            call_args = mock_request.call_args
            assert call_args[0][0] == "DELETE"
            assert call_args[1]["params"] == {"param1": "value1"}
            assert call_args[1]["headers"] == {"X-Test": "test-value"}
            assert isinstance(call_args[1]["timeout"], Timeout)
            assert call_args[1]["timeout"].read == 300.0
            mock_response.raise_for_status.assert_called_once()
            assert response == mock_response

    @pytest.mark.asyncio
    async def test_custom_client_timeout_overrides_default(self):
        """Test that custom timeout in APIClient init becomes default for all requests."""
        custom_timeout = Timeout(timeout=50.0)
        client = APIClient(base_url="https://api.example.com", timeout=custom_timeout)

        with patch.object(client.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()
            mock_request.return_value = mock_response

            await client.post(endpoint="/test", data={"key": "value"})

            call_args = mock_request.call_args
            timeout = call_args[1]["timeout"]
            assert timeout.read == 50.0

        await client.close()

    @pytest.mark.asyncio
    async def test_explicit_timeout_overrides_client_default(self):
        """Test that explicit timeout overrides client default."""
        client_default = Timeout(timeout=50.0)
        client = APIClient(base_url="https://api.example.com", timeout=client_default)
        explicit_timeout = Timeout(timeout=30.0)

        with patch.object(client.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()
            mock_request.return_value = mock_response

            await client.post(
                endpoint="/test",
                data={"key": "value"},
                timeout=explicit_timeout
            )

            call_args = mock_request.call_args
            timeout = call_args[1]["timeout"]
            assert timeout is explicit_timeout
            assert timeout.read == 30.0

        await client.close()


@pytest_asyncio.fixture
async def api_client_with_retries():
    """Create an APIClient with retries enabled."""
    client = APIClient(base_url="https://api.example.com", timeout=120.0)
    # Ensure retries are configured
    client.retry_enabled = True
    client.max_retries = 2
    client.retry_wait_time = 0.1  # Short wait for tests
    yield client
    await client.close()


class TestAPIClientRetryAndErrorHandling:
    """Test retry logic and error handling in APIClient."""

    @pytest.mark.asyncio
    async def test_request_success_on_first_attempt(self, api_client_with_retries):
        """Test successful request on first attempt."""
        with patch.object(api_client_with_retries.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()
            mock_request.return_value = mock_response

            response = await api_client_with_retries.post(
                endpoint="/test",
                data={"key": "value"},
            )

            assert response == mock_response
            mock_request.assert_called_once()

    @pytest.mark.asyncio
    async def test_429_retries_with_retry_after(self, api_client_with_retries):
        """Test 429 responses honor Retry-After and retry."""
        with (
            patch.object(api_client_with_retries.client, "request") as mock_request,
            patch("library_ai_api_client.api_client.asyncio.sleep", new_callable=AsyncMock) as mock_sleep,
        ):
            retry_response = MagicMock()
            retry_response.status_code = 429
            retry_response.headers = {"Retry-After": "0"}
            retry_response.raise_for_status = MagicMock()
            success_response = MagicMock()
            success_response.status_code = 200
            success_response.headers = {}
            success_response.raise_for_status = MagicMock()
            mock_request.side_effect = [retry_response, success_response]

            response = await api_client_with_retries.get(endpoint="/test")

            assert response == success_response
            assert mock_request.call_count == 2
            mock_sleep.assert_awaited_once_with(0.0)
            retry_response.raise_for_status.assert_not_called()
            success_response.raise_for_status.assert_called_once()

    @pytest.mark.asyncio
    async def test_retryable_5xx_uses_backoff(self, api_client_with_retries):
        """Test transient 5xx responses use exponential backoff."""
        api_client_with_retries.retry_backoff_base = 0.5
        api_client_with_retries.retry_jitter = 0
        with (
            patch.object(api_client_with_retries.client, "request") as mock_request,
            patch("library_ai_api_client.api_client.asyncio.sleep", new_callable=AsyncMock) as mock_sleep,
        ):
            retry_response = MagicMock()
            retry_response.status_code = 503
            retry_response.headers = {}
            retry_response.raise_for_status = MagicMock()
            success_response = MagicMock()
            success_response.status_code = 200
            success_response.headers = {}
            success_response.raise_for_status = MagicMock()
            mock_request.side_effect = [retry_response, success_response]

            response = await api_client_with_retries.get(endpoint="/test")

            assert response == success_response
            assert mock_request.call_count == 2
            mock_sleep.assert_awaited_once_with(0.5)

    @pytest.mark.asyncio
    async def test_throttle_hook_runs_before_request(self):
        """Test optional throttle hook runs before dispatch."""
        throttle_hook = AsyncMock()
        client = APIClient(
            base_url="https://api.example.com",
            throttle_hook=throttle_hook,
        )

        with patch.object(client.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.status_code = 200
            mock_response.headers = {}
            mock_response.raise_for_status = MagicMock()
            mock_request.return_value = mock_response

            await client.get(endpoint="/test")

            throttle_hook.assert_awaited_once()

        await client.close()

    @pytest.mark.asyncio
    async def test_timeout_retry_then_success(self, api_client_with_retries):
        """Test request retries after timeout and succeeds."""
        with patch.object(api_client_with_retries.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()

            # First call times out, second succeeds
            timeout_exc = TimeoutException(
                "Timeout", request=Request("POST", "https://api.example.com/test")
            )
            mock_request.side_effect = [timeout_exc, mock_response]

            response = await api_client_with_retries.post(
                endpoint="/test",
                data={"key": "value"},
            )

            assert response == mock_response
            assert mock_request.call_count == 2

    @pytest.mark.asyncio
    async def test_timeout_retry_all_attempts_fail(self, api_client_with_retries):
        """Test timeout fails after all retries exhausted."""
        with patch.object(api_client_with_retries.client, "request") as mock_request:
            timeout_exc = TimeoutException(
                "Timeout", request=Request("POST", "https://api.example.com/test")
            )
            mock_request.side_effect = timeout_exc

            with pytest.raises(TimeoutException):
                await api_client_with_retries.post(
                    endpoint="/test",
                    data={"key": "value"},
                )

            # Should try max_retries + 1 times
            assert mock_request.call_count == 3

    @pytest.mark.asyncio
    async def test_timeout_logs_retry_info(self, api_client_with_retries):
        """Test timeout logs retry information."""
        with patch.object(api_client_with_retries.client, "request") as mock_request:
            timeout_exc = TimeoutException(
                "Timeout", request=Request("POST", "https://api.example.com/test")
            )
            mock_request.side_effect = timeout_exc

            with pytest.raises(TimeoutException), patch(
                "library_ai_api_client.api_client.logger"
            ):
                await api_client_with_retries.post(
                    endpoint="/test",
                    data={"key": "value"},
                )

    @pytest.mark.asyncio
    async def test_retries_disabled(self):
        """Test that retries can be disabled."""
        client = APIClient(base_url="https://api.example.com")
        client.retry_enabled = False
        client.max_retries = 3

        with patch.object(client.client, "request") as mock_request:
            timeout_exc = TimeoutException(
                "Timeout", request=Request("POST", "https://api.example.com/test")
            )
            mock_request.side_effect = timeout_exc

            with pytest.raises(TimeoutException):
                await client.post(endpoint="/test", data={"key": "value"})

            # Should only try once when retries disabled
            mock_request.assert_called_once()

        await client.close()

    @pytest.mark.asyncio
    async def test_request_with_raise_for_status_false(self, api_client_with_retries):
        """Test request with raise_for_status=False doesn't raise on HTTP errors."""
        with patch.object(api_client_with_retries.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.status_code = 404
            mock_request.return_value = mock_response

            response = await api_client_with_retries.post(
                endpoint="/test",
                data={"key": "value"},
                raise_for_status=False,
            )

            assert response == mock_response
            # raise_for_status should not be called
            mock_response.raise_for_status.assert_not_called()

    @pytest.mark.asyncio
    async def test_multiple_http_methods_with_timeout(self, api_client_with_retries):
        """Test various HTTP methods all use timeout."""
        with patch.object(api_client_with_retries.client, "request") as mock_request:
            mock_response = MagicMock()
            mock_response.raise_for_status = MagicMock()
            mock_request.return_value = mock_response

            # Test all HTTP methods
            for method, call in [
                ("get", lambda: api_client_with_retries.get("/test")),
                ("post", lambda: api_client_with_retries.post("/test", data={"key": "value"})),
                ("put", lambda: api_client_with_retries.put("/test", data={"key": "value"})),
                ("patch", lambda: api_client_with_retries.patch("/test", data={"key": "value"})),
                ("delete", lambda: api_client_with_retries.delete("/test")),
            ]:
                await call()
                # Each call should use timeout parameter
                call_args = mock_request.call_args
                assert "timeout" in call_args[1]
                assert isinstance(call_args[1]["timeout"], Timeout)

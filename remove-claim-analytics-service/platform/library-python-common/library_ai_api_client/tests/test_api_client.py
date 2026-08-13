import pytest
import pytest_asyncio
from unittest.mock import MagicMock, patch
from httpx import Response, Request, HTTPError, USE_CLIENT_DEFAULT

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

    def test_build_refresh_request(self, dify_login_auth):
        request = dify_login_auth.build_refresh_request()

        assert request.method == "POST"
        assert request.url == "https://api.example.com/console/api/login"
        assert (
            request.content == b'{"email":"test@example.com","password":"password123"}'
        )
        assert request.headers["Content-Type"] == "application/json"

    def test_update_tokens(self, dify_login_auth):
        mock_response = MagicMock()
        mock_response.json.return_value = {
            "data": {
                "access_token": "new_access_token",
                "refresh_token": "new_refresh_token",
            }
        }

        dify_login_auth.update_tokens(mock_response)

        assert dify_login_auth.access_token == "new_access_token"
        assert dify_login_auth.refresh_token == "new_refresh_token"

    def test_update_tokens_invalid_json(self, dify_login_auth):
        mock_response = MagicMock()
        mock_response.json.side_effect = ValueError("Invalid JSON")
        mock_response.text = "invalid json response"

        with pytest.raises(ValueError, match=r"Failed to parse response JSON"):
            dify_login_auth.update_tokens(mock_response)

    def test_update_tokens_missing_data_field(self, dify_login_auth):
        mock_response = MagicMock()
        mock_response.json.return_value = {"error": "some error"}

        with pytest.raises(ValueError, match=r"Missing 'data' field in response"):
            dify_login_auth.update_tokens(mock_response)

    def test_update_tokens_data_not_dict(self, dify_login_auth):
        mock_response = MagicMock()
        mock_response.json.return_value = {"data": "not a dict"}

        with pytest.raises(ValueError, match=r"'data' field is not a dictionary"):
            dify_login_auth.update_tokens(mock_response)

    @pytest.mark.asyncio
    async def test_auth_flow_success(self, dify_login_auth):
        request = Request("GET", "https://api.example.com/resource")

        # Create a successful response
        response = Response(200)

        auth_gen = dify_login_auth.auth_flow(request)
        auth_request = next(auth_gen)

        assert auth_request.headers["Authorization"] == "Bearer initial_access_token"

        try:
            auth_gen.send(response)
        except StopIteration:
            pass

    @pytest.mark.asyncio
    async def test_auth_flow_with_refresh(self, dify_login_auth):
        request = Request("GET", "https://api.example.com/resource")

        # Create a 401 response to trigger token refresh
        unauthorized_response = Response(401)

        # Create a successful refresh response
        refresh_response = Response(200)
        refresh_response.json = MagicMock(
            return_value={
                "data": {
                    "access_token": "refreshed_access_token",
                    "refresh_token": "refreshed_refresh_token",
                }
            }
        )

        # Create a successful final response
        success_response = Response(200)

        auth_gen = dify_login_auth.auth_flow(request)

        # Send initial request
        auth_request = next(auth_gen)
        assert auth_request.headers["Authorization"] == "Bearer initial_access_token"

        # Send 401 response to trigger refresh
        refresh_request = auth_gen.send(unauthorized_response)
        assert refresh_request.url == "https://api.example.com/console/api/login"

        # Send refresh response
        updated_request = auth_gen.send(refresh_response)
        assert updated_request.headers["Authorization"] == "Bearer refreshed_access_token"

        # Send final successful response
        try:
            auth_gen.send(success_response)
        except StopIteration:
            pass

        # Verify tokens were updated
        assert dify_login_auth.access_token == "refreshed_access_token"
        assert dify_login_auth.refresh_token == "refreshed_refresh_token"

    def test_refresh_tokens_with_retry_success_first_attempt(self, dify_login_auth):
        """Test successful token refresh on first attempt."""
        # Create a successful refresh response
        refresh_response = Response(200)
        refresh_response.json = MagicMock(
            return_value={
                "data": {
                    "access_token": "new_access_token",
                    "refresh_token": "new_refresh_token",
                }
            }
        )

        # Create the generator and test it
        refresh_gen = dify_login_auth._refresh_tokens_with_retry()
        refresh_request = next(refresh_gen)
        
        # Verify the refresh request is correct
        assert refresh_request.method == "POST"
        assert refresh_request.url == "https://api.example.com/console/api/login"

        # Send the successful response
        try:
            refresh_gen.send(refresh_response)
        except StopIteration:
            pass

        # Verify tokens were updated
        assert dify_login_auth.access_token == "new_access_token"
        assert dify_login_auth.refresh_token == "new_refresh_token"

    def test_refresh_tokens_with_retry_success_second_attempt(self, dify_login_auth):
        """Test successful token refresh on second attempt."""
        # Create mock responses
        failed_response = MagicMock()
        failed_response.status_code = 500
        failed_response.text = "Internal Server Error"
        
        success_response = MagicMock()
        success_response.status_code = 200
        success_response.json.return_value = {
            "data": {
                "access_token": "retry_access_token",
                "refresh_token": "retry_refresh_token",
            }
        }

        # Mock time.sleep to avoid actual delays in tests
        with patch('time.sleep'):
            # Create the generator
            refresh_gen = dify_login_auth._refresh_tokens_with_retry()
            
            # First attempt fails
            next(refresh_gen)
            
            # Send failed response and handle sleep
            try:
                refresh_gen.send(failed_response)
            except StopIteration:
                pass
            
            # Second attempt succeeds
            try:
                refresh_gen.send(success_response)
            except StopIteration:
                pass

            # Verify tokens were updated
            assert dify_login_auth.access_token == "retry_access_token"
            assert dify_login_auth.refresh_token == "retry_refresh_token"

    def test_refresh_tokens_with_retry_all_attempts_fail(self, dify_login_auth):
        """Test token refresh failure after all retry attempts."""
        # Create mock failed response
        failed_response = MagicMock()
        failed_response.status_code = 401
        failed_response.text = "Unauthorized"
        
        # Mock time.sleep to avoid actual delays in tests
        with patch('time.sleep'):
            # Create the generator
            refresh_gen = dify_login_auth._refresh_tokens_with_retry()
            
            # First attempt
            next(refresh_gen)
            
            # Send failed responses and handle sleep between attempts
            try:
                refresh_gen.send(failed_response)  # First failure
            except StopIteration:
                pass
            
            try:
                refresh_gen.send(failed_response)  # Second failure  
            except StopIteration:
                pass
            
            # Third attempt should raise ValueError
            with pytest.raises(ValueError, match=r"Token refresh failed after 3 attempts"):
                refresh_gen.send(failed_response)

    def test_refresh_tokens_with_retry_exception_handling(self, dify_login_auth):
        """Test token refresh with exception during refresh."""
        # Mock the build_refresh_request to return a simple request
        with patch.object(dify_login_auth, 'build_refresh_request') as mock_build:
            mock_request = Request("POST", "https://api.example.com/console/api/login")
            mock_build.return_value = mock_request
            
            # Mock time.sleep to avoid actual delays in tests
            with patch('time.sleep'):
                # Create the generator
                refresh_gen = dify_login_auth._refresh_tokens_with_retry()
                
                # First attempt - get the request
                refresh_request = next(refresh_gen)
                assert refresh_request == mock_request
                
                # Create a mock failed response for all attempts
                failed_response = MagicMock()
                failed_response.status_code = 500
                failed_response.text = "Server Error"
                
                # All attempts should fail with sleep between attempts
                try:
                    refresh_gen.send(failed_response)  # First failure
                except StopIteration:
                    pass
                
                try:
                    refresh_gen.send(failed_response)  # Second failure
                except StopIteration:
                    pass
                
                # Third attempt should raise ValueError
                with pytest.raises(ValueError, match=r"Token refresh failed after 3 attempts"):
                    refresh_gen.send(failed_response)

    @pytest.mark.asyncio
    async def test_auth_flow_refresh_failure_handling(self, dify_login_auth):
        """Test auth flow when token refresh fails completely."""
        request = Request("GET", "https://api.example.com/resource")

        # Create a 401 response to trigger token refresh
        unauthorized_response = Response(401)

        # Create mock failed refresh responses
        failed_refresh_response = MagicMock()
        failed_refresh_response.status_code = 500
        failed_refresh_response.text = "Server Error"

        # Mock time.sleep to avoid actual delays in tests
        with patch('time.sleep'):
            auth_gen = dify_login_auth.auth_flow(request)

            # Send initial request
            auth_request = next(auth_gen)
            assert auth_request.headers["Authorization"] == "Bearer initial_access_token"

            # Send 401 response to trigger refresh
            refresh_request = auth_gen.send(unauthorized_response)
            assert refresh_request.url == "https://api.example.com/console/api/login"

            # First refresh attempt fails (triggers sleep)
            auth_gen.send(failed_refresh_response)
            
            # Second refresh attempt fails (triggers sleep)
            auth_gen.send(failed_refresh_response)
            
            # Third attempt should fail and raise ValueError
            with pytest.raises(ValueError, match=r"Token refresh failed after 3 attempts"):
                auth_gen.send(failed_refresh_response)

    @pytest.mark.asyncio
    async def test_auth_flow_with_retry_logic_integration(self, dify_login_auth):
        """Test complete auth flow with retry logic integration."""
        request = Request("GET", "https://api.example.com/resource")

        # Create responses
        unauthorized_response = Response(401)
        
        # First refresh attempt fails
        failed_refresh_response = MagicMock()
        failed_refresh_response.status_code = 500
        failed_refresh_response.text = "Temporary error"
        
        # Second refresh attempt succeeds
        success_refresh_response = Response(200)
        success_refresh_response.json = MagicMock(
            return_value={
                "data": {
                    "access_token": "retry_success_token",
                    "refresh_token": "retry_success_refresh",
                }
            }
        )
        
        # Final successful response
        final_response = Response(200)

        # Mock time.sleep to avoid actual delays in tests
        with patch('time.sleep'):
            auth_gen = dify_login_auth.auth_flow(request)

            # Send initial request
            auth_request = next(auth_gen)
            assert auth_request.headers["Authorization"] == "Bearer initial_access_token"

            # Send 401 response to trigger refresh
            auth_gen.send(unauthorized_response)
            
            # First refresh attempt fails (triggers sleep)
            auth_gen.send(failed_refresh_response)
            
            # Second refresh attempt succeeds
            updated_request = auth_gen.send(success_refresh_response)
            assert updated_request.headers["Authorization"] == "Bearer retry_success_token"

            # Send final successful response
            try:
                auth_gen.send(final_response)
            except StopIteration:
                pass

            # Verify tokens were updated correctly
            assert dify_login_auth.access_token == "retry_success_token"
            assert dify_login_auth.refresh_token == "retry_success_refresh"

    @pytest.mark.asyncio
    @pytest.mark.asyncio
    async def test_auth_flow_handles_json_parsing_errors(self, dify_login_auth):
        """Test auth flow handles JSON parsing errors during token refresh."""
        request = Request("GET", "https://api.example.com/resource")
        unauthorized_response = Response(401)
        
        # Create a response that causes JSON parsing error
        bad_json_response = MagicMock()
        bad_json_response.status_code = 200
        bad_json_response.json.side_effect = ValueError("Invalid JSON")
        bad_json_response.text = "Invalid JSON response"

        # Mock time.sleep to avoid actual delays in tests
        with patch('time.sleep'):
            auth_gen = dify_login_auth.auth_flow(request)

            # Send initial request
            auth_request = next(auth_gen)
            assert auth_request.headers["Authorization"] == "Bearer initial_access_token"

            # Send 401 response to trigger refresh
            auth_gen.send(unauthorized_response)
            
            # Send bad JSON response - should handle the exception
            with pytest.raises(ValueError, match=r"Token refresh failed after 3 attempts"):
                # The JSON parsing error should be caught and retried 3 times
                for _ in range(3):
                    auth_gen.send(bad_json_response)

    def test_auth_flow_edge_cases_coverage(self, dify_login_auth):
        """Test edge cases for comprehensive coverage."""
        # Test with missing access_token initially
        dify_login_auth.access_token = None
        request = Request("GET", "https://api.example.com/resource")
        
        auth_gen = dify_login_auth.auth_flow(request)
        auth_request = next(auth_gen)
        
        # Should still add Authorization header even with None token
        assert auth_request.headers["Authorization"] == "Bearer None"
        
        # Test successful response (no refresh needed)
        success_response = Response(200)
        try:
            auth_gen.send(success_response)
        except StopIteration:
            pass


class TestAPIClient:
    @pytest.mark.asyncio
    async def test_init(self):
        auth = APITokenAuth(token="test_token")
        client = APIClient(base_url="https://api.example.com/", auth=auth)

        assert client.base_url == "https://api.example.com"
        assert client.client.auth == auth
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

            mock_request.assert_called_once_with(
                "GET",
                "https://api.example.com/test",
                params={"param1": "value1"},
                json=None,
                files=None,
                headers={"X-Test": "test-value"},
                timeout=USE_CLIENT_DEFAULT,
            )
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

            mock_request.assert_called_once_with(
                "POST",
                "https://api.example.com/test",
                params=None,
                json={"key": "value"},
                files=None,
                headers={"X-Test": "test-value"},
                timeout=USE_CLIENT_DEFAULT,
            )
            mock_response.raise_for_status.assert_called_once()
            assert response == mock_response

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

            mock_request.assert_called_once_with(
                "PUT",
                "https://api.example.com/test",
                params=None,
                json={"key": "value"},
                files=None,
                headers={"X-Test": "test-value"},
                timeout=USE_CLIENT_DEFAULT,
            )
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

            mock_request.assert_called_once_with(
                "PATCH",
                "https://api.example.com/test",
                params=None,
                json={"key": "value"},
                files=None,
                headers={"X-Test": "test-value"},
                timeout=USE_CLIENT_DEFAULT,
            )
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

            mock_request.assert_called_once_with(
                "DELETE",
                "https://api.example.com/test",
                params={"param1": "value1"},
                json=None,
                files=None,
                headers={"X-Test": "test-value"},
                timeout=USE_CLIENT_DEFAULT,
            )
            mock_response.raise_for_status.assert_called_once()
            assert response == mock_response

    @pytest.mark.asyncio
    async def test_http_error_handling(self, api_client):
        with patch.object(api_client.client, "get") as mock_get:
            # Create a request
            mock_request = Request("GET", "https://api.example.com/test")

            from httpx import RequestError

            http_error = RequestError("Error", request=mock_request)

            mock_get.side_effect = http_error

            with pytest.raises(HTTPError):
                await api_client.get("/test")

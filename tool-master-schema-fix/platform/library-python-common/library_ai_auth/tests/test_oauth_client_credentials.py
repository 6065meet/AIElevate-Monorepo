import asyncio
import time
from urllib.parse import parse_qs

import httpx
import pytest
import respx

from library_ai_auth.oauth_client_credentials import (
    OAuthClientCredentialsAuth,
    check_scopes,
)

TOKEN_URL = "https://idp.example.com/oauth/token"
CLIENT_ID = "test-client"
CLIENT_SECRET = "test-secret"


@pytest.fixture
def oauth_auth():
    return OAuthClientCredentialsAuth(TOKEN_URL, CLIENT_ID, CLIENT_SECRET, skew=5)


@pytest.mark.asyncio
@respx.mock
async def test_fresh_token_acquisition(oauth_auth):
    """Test retrieving a new access token when none exists."""
    respx.post(TOKEN_URL).mock(
        return_value=httpx.Response(
            200, json={"access_token": "test-token", "expires_in": 300}
        )
    )

    # We trigger the flow by making a dummy request
    async with httpx.AsyncClient(auth=oauth_auth) as client:
        # mock the actual endpoint so it doesn't try to connect
        respx.get("https://api.example.com/data").mock(return_value=httpx.Response(200))
        await client.get("https://api.example.com/data")

    assert oauth_auth.access_token == "test-token"
    assert oauth_auth.expires_at > time.time() + 290
    assert respx.calls.call_count == 2  # 1 token request, 1 actual request

    # Check headers of actual request
    actual_request = respx.calls.last.request
    assert actual_request.headers["Authorization"] == "Bearer test-token"


@pytest.mark.asyncio
@respx.mock
async def test_token_request_includes_scope():
    """Test scope is sent when configured."""
    auth = OAuthClientCredentialsAuth(
        TOKEN_URL,
        CLIENT_ID,
        CLIENT_SECRET,
        scope="athena/service/Athenanet.MDP.*",
    )
    respx.post(TOKEN_URL).mock(
        return_value=httpx.Response(
            200, json={"access_token": "scoped-token", "expires_in": 300}
        )
    )

    async with httpx.AsyncClient(auth=auth) as client:
        respx.get("https://api.example.com/data").mock(return_value=httpx.Response(200))
        await client.get("https://api.example.com/data")

    token_request = next(
        call.request for call in respx.calls if call.request.url == TOKEN_URL
    )
    body = parse_qs(token_request.content.decode())
    assert body["scope"] == ["athena/service/Athenanet.MDP.*"]


@pytest.mark.asyncio
@respx.mock
async def test_token_request_joins_sequence_scope():
    """Test multiple scopes are serialized as a space-delimited string."""
    auth = OAuthClientCredentialsAuth(
        TOKEN_URL,
        CLIENT_ID,
        CLIENT_SECRET,
        scope=["system/Patient.read", "system/Encounter.read"],
    )
    respx.post(TOKEN_URL).mock(
        return_value=httpx.Response(
            200, json={"access_token": "scoped-token", "expires_in": 300}
        )
    )

    async with httpx.AsyncClient(auth=auth) as client:
        respx.get("https://api.example.com/data").mock(return_value=httpx.Response(200))
        await client.get("https://api.example.com/data")

    token_request = next(
        call.request for call in respx.calls if call.request.url == TOKEN_URL
    )
    body = parse_qs(token_request.content.decode())
    assert body["scope"] == ["system/Patient.read system/Encounter.read"]


@pytest.mark.asyncio
@respx.mock
async def test_token_cached_within_skew(oauth_auth):
    """Test retrieving a cached access token."""
    # Pre-populate token
    oauth_auth.access_token = "cached-token"
    oauth_auth.expires_at = time.time() + 100  # expires in 100s, skew is 5s

    async with httpx.AsyncClient(auth=oauth_auth) as client:
        respx.get("https://api.example.com/data").mock(return_value=httpx.Response(200))
        await client.get("https://api.example.com/data")

    # No token request should have been made
    assert len([c for c in respx.calls if c.request.url == TOKEN_URL]) == 0

    actual_request = respx.calls.last.request
    assert actual_request.headers["Authorization"] == "Bearer cached-token"


@pytest.mark.asyncio
@respx.mock
async def test_token_refreshed_when_expired(oauth_auth):
    """Test retrieving a new access token when cached one is expired.
    
    This includes if it's within the skew limit.
    """
    oauth_auth.access_token = "expired-token"
    oauth_auth.expires_at = (
        time.time() + 3
    )  # expires in 3s, skew is 5s (so it should refresh)

    respx.post(TOKEN_URL).mock(
        return_value=httpx.Response(
            200, json={"access_token": "new-token", "expires_in": 300}
        )
    )

    async with httpx.AsyncClient(auth=oauth_auth) as client:
        respx.get("https://api.example.com/data").mock(return_value=httpx.Response(200))
        await client.get("https://api.example.com/data")

    assert oauth_auth.access_token == "new-token"
    assert len([c for c in respx.calls if c.request.url == TOKEN_URL]) == 1


@pytest.mark.asyncio
@respx.mock
async def test_401_triggers_retry(oauth_auth):
    """Test that a 401 response from resource server triggers retry.
    
    This includes token refresh.
    """
    oauth_auth.access_token = "valid-token-but-rejected"
    oauth_auth.expires_at = time.time() + 1000

    # First get returns 401, second returns 200
    route = respx.get("https://api.example.com/data")
    route.side_effect = [
        httpx.Response(401),
        httpx.Response(200, json={"success": True}),
    ]

    # Mock token refresh
    respx.post(TOKEN_URL).mock(
        return_value=httpx.Response(
            200, json={"access_token": "refreshed-token", "expires_in": 300}
        )
    )

    async with httpx.AsyncClient(auth=oauth_auth) as client:
        resp = await client.get("https://api.example.com/data")

    assert resp.status_code == 200
    assert oauth_auth.access_token == "refreshed-token"

    # 1st get (401), 1 token post, 2nd get (200) = 3 calls total
    assert respx.calls.call_count == 3

    get_calls = [
        c for c in respx.calls if c.request.url == "https://api.example.com/data"
    ]
    assert len(get_calls) == 2
    assert (
        get_calls[0].request.headers["Authorization"]
        == "Bearer valid-token-but-rejected"
    )
    assert get_calls[1].request.headers["Authorization"] == "Bearer refreshed-token"


@pytest.mark.asyncio
@respx.mock
async def test_token_endpoint_error_raises(oauth_auth):
    """Test that an error from the token endpoint raises an HTTPStatusError."""
    respx.post(TOKEN_URL).mock(
        return_value=httpx.Response(400, json={"error": "invalid_client"})
    )

    async with httpx.AsyncClient(auth=oauth_auth) as client:
        respx.get("https://api.example.com/data").mock(return_value=httpx.Response(200))
        with pytest.raises(httpx.HTTPStatusError):
            await client.get("https://api.example.com/data")


@pytest.mark.asyncio
@respx.mock
async def test_concurrent_refresh_uses_lock():
    """Test that concurrent requests only trigger a single token refresh."""
    auth = OAuthClientCredentialsAuth(TOKEN_URL, CLIENT_ID, CLIENT_SECRET)

    # We will simulate a slow token endpoint to ensure concurrency lock kicks in
    async def slow_token_response(request):
        await asyncio.sleep(0.1)
        return httpx.Response(
            200, json={"access_token": "concurrent-token", "expires_in": 300}
        )

    respx.post(TOKEN_URL).mock(side_effect=slow_token_response)
    respx.get("https://api.example.com/data").mock(return_value=httpx.Response(200))

    async with httpx.AsyncClient(auth=auth) as client:
        # Fire two requests concurrently
        req1 = client.get("https://api.example.com/data")
        req2 = client.get("https://api.example.com/data")
        await asyncio.gather(req1, req2)

    assert auth.access_token == "concurrent-token"
    # Even with two requests, token endpoint should only be hit once because of the lock
    assert len([c for c in respx.calls if c.request.url == TOKEN_URL]) == 1


# --- check_scopes tests ---


def test_check_scopes_all_present():
    token = {"scope": "read write admin"}
    assert check_scopes(token, ["read", "admin"]) is True


def test_check_scopes_missing_one():
    token = {"scope": "read write"}
    with pytest.raises(ValueError, match="Missing required scopes: admin"):
        check_scopes(token, ["read", "admin"])


def test_check_scopes_empty_token():
    token = {}
    with pytest.raises(ValueError, match="Missing required scopes: read"):
        check_scopes(token, ["read"])


def test_check_scopes_superset_passes():
    token = {"scope": "read write admin offline_access profile email"}
    assert check_scopes(token, ["read", "profile"]) is True

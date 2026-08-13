"""OAuth2 client credentials authentication handler for httpx."""

import asyncio
import logging
import time
from collections.abc import Sequence

import httpx

logger = logging.getLogger()


class OAuthClientCredentialsAuth(httpx.Auth):
    """Generic OAuth2 Client Credentials flow auth handler for httpx.

    Acquires and caches a bearer token from any standards-compliant token endpoint.
    Automatically refreshes the token when it is about to expire (skew seconds early)
    or when the server returns a 401.

    Usage:
        auth = OAuthClientCredentialsAuth(
            token_url="https://idp.example.com/oauth/token",
            client_id="my-client",
            client_secret="my-secret",
            scope="read write",
        )
        async with httpx.AsyncClient(auth=auth) as client:
            resp = await client.get("https://api.example.com/resource")
    """

    requires_request_body = True

    def __init__(
        self,
        token_url: str,
        client_id: str,
        client_secret: str,
        *,
        scope: str | Sequence[str] | None = None,
        skew: int = 30,
    ):
        """Initialize the OAuth2 Client Credentials auth handler."""
        self.token_url = token_url
        self.client_id = client_id
        self.client_secret = client_secret
        self.scope = self._format_scope(scope)
        self.skew = skew
        self.access_token: str | None = None
        self.expires_at: float = 0.0
        self._lock = asyncio.Lock()
        self._token_client = httpx.AsyncClient()

    async def async_auth_flow(self, request):
        """Execute the asynchronous authentication flow.
        
        Ensures a valid token is present and handles 401 retries.
        """
        await self._ensure_token()
        request.headers["Authorization"] = f"Bearer {self.access_token}"

        response = yield request
        if response.status_code == 401:
            await response.aread()
            logger.info("Received 401 Unauthorized, forcing token refresh")
            await self._refresh_token()
            request.headers["Authorization"] = f"Bearer {self.access_token}"
            yield request

    async def _ensure_token(self):
        """Return immediately if token is still valid, otherwise refresh."""
        if self.access_token and time.time() < self.expires_at - self.skew:
            return
        async with self._lock:
            if self.access_token and time.time() < self.expires_at - self.skew:
                return
            await self._refresh_token()

    async def _refresh_token(self):
        """POST to the token endpoint and update cached credentials."""
        logger.debug(f"Requesting new access token from {self.token_url}")
        request_data = {
            "grant_type": "client_credentials",
            "client_id": self.client_id,
            "client_secret": self.client_secret,
        }
        if self.scope:
            request_data["scope"] = self.scope

        resp = await self._token_client.post(
            self.token_url,
            data=request_data,
        )
        try:
            resp.raise_for_status()
        except httpx.HTTPStatusError as e:
            logger.error(
                f"Failed to obtain token from {self.token_url}: {e.response.text}"
            )
            raise

        data = resp.json()
        self.access_token = data["access_token"]
        expires_in = data.get("expires_in", 300)
        self.expires_at = time.time() + expires_in
        logger.debug(f"Successfully acquired token, expires in {expires_in} seconds")

    async def aclose(self):
        """Close the underlying token client."""
        await self._token_client.aclose()

    def _format_scope(self, scope: str | Sequence[str] | None) -> str | None:
        """Normalize OAuth scopes to the space-delimited token request format."""
        if scope is None:
            return None
        if isinstance(scope, str):
            return scope
        return " ".join(scope)


def check_scopes(decoded_token: dict, required_scopes: list[str]) -> bool:
    """Verify that the decoded JWT contains all required OAuth2 scopes.

    The 'scope' claim is a space-separated string per RFC 8693.
    Raises ValueError if any required scope is missing.
    """
    raw_scope = decoded_token.get("scope", "")
    granted_scopes = set(raw_scope.split()) if raw_scope else set()

    missing = [s for s in required_scopes if s not in granted_scopes]
    if missing:
        raise ValueError(f"Missing required scopes: {', '.join(missing)}")

    return True

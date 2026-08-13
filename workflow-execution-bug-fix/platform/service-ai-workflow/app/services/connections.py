"""Async service for interacting with the Service-AI-Connections."""

from fastapi import HTTPException
from httpx import HTTPStatusError, RequestError, TimeoutException
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings


class ConnectionsServiceUnavailable(Exception):
    """Raised when the connections service is unreachable."""

    pass


class ConnectionsServiceClient:
    """Async client for communicating with the Service-AI-Connections API."""

    def __init__(self):
        """Initialize the ConnectionsServiceClient with a shared async API client."""
        self.logger = setup_logging("service-ai-workflow-server")
        self.client = APIClient(base_url=settings.CONNECTIONS_SERVICE_URL)

    async def _request(self, method: str, endpoint: str, **kwargs):
        """HTTP request helper."""
        try:
            self.logger.debug(f"{method.upper()} {endpoint} | Payload: {kwargs}")
            http_method = getattr(self.client, method)
            response = await http_method(endpoint, **kwargs)
            self.logger.debug(f"Response status: {response.status_code}")

            # Raise HTTPStatusError for non-2xx responses
            response.raise_for_status()

            # Check if response is JSON
            content_type = response.headers.get("content-type", "")
            if "application/json" in content_type:
                return response.json()
            else:
                # Return text if not JSON
                return await response.text()

        except (TimeoutException, RequestError) as ex:
            self.logger.error(f"Connections service request failed: {ex}")
            raise ConnectionsServiceUnavailable(f"Failed to contact {endpoint}") from ex
        except HTTPStatusError as he:
            error_detail = (
                f"HTTP error {he.response.status_code} on {method.upper()} {endpoint}"
            )
            self.logger.error(f"{error_detail}: {he.response.text}")

            # Convert to appropriate HTTPException
            if he.response.status_code == 404:
                raise HTTPException(
                    status_code=404, detail="Connection not found"
                ) from he
            elif he.response.status_code == 503:
                raise HTTPException(
                    status_code=503, detail="Connections service unavailable"
                ) from he
            else:
                raise HTTPException(
                    status_code=he.response.status_code,
                    detail=f"Connections service error: {he.response.text}",
                ) from he

    async def get_connection(self, connection_id: str) -> dict:
        """Get a specific connection by ID."""
        try:
            return await self._request("get", f"/api/v1/connections/{connection_id}")
        except ConnectionsServiceUnavailable as ex:
            raise HTTPException(
                status_code=503, detail="Connections service is currently unavailable"
            ) from ex

    async def list_connections(self) -> list[dict]:
        """Retrieve all available connections."""
        try:
            return await self._request("get", "/api/v1/connections")
        except ConnectionsServiceUnavailable as ex:
            raise HTTPException(
                status_code=503, detail="Connections service is currently unavailable"
            ) from ex

    async def update_connection(self, connection_id: str, payload: dict) -> dict:
        """Update a connection."""
        try:
            return await self._request(
                "patch", f"/api/v1/connections/{connection_id}", json=payload
            )
        except ConnectionsServiceUnavailable as ex:
            raise HTTPException(
                status_code=503, detail="Connections service is currently unavailable"
            ) from ex

    async def close(self):
        """Gracefully close the HTTP client."""
        await self.client.close()

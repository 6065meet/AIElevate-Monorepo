"""Unified Connections Service Client for Service-AI-Connections API."""

from httpx import HTTPStatusError, RequestError, TimeoutException
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from library_ai_connections_client.core.config import settings


class ConnectionsServiceUnavailable(Exception):
    """Raised when connections service is unavailable due to connection or timeout errors."""

    pass


class ConnectionsServiceClient:
    """Unified async client for communicating with the Service-AI-Connections API."""

    def __init__(self):
        self.logger = setup_logging()
        self.client = APIClient(settings.CONNECTIONS_SERVICE_URL)

    async def _request(self, method: str, endpoint: str, **kwargs):
        try:
            self.logger.debug(f"{method.upper()} {endpoint} | Payload: {kwargs}")
            http_method = getattr(self.client, method)
            response = await http_method(endpoint, **kwargs)
            self.logger.debug(f"Response status: {response.status_code}")
            return response.json()
        except (TimeoutException, RequestError) as ex:
            self.logger.error(f"Connections service request failed: {ex}")
            raise ConnectionsServiceUnavailable(f"Failed to contact {endpoint}") from ex
        except HTTPStatusError as he:
            self.logger.error(
                f"HTTP error on {method.upper()} {endpoint}: {he.response.text}"
            )
            raise

    async def get_connection(self, connection_id: str) -> dict:
        """Get a specific connection by ID."""
        return await self._request("get", f"/api/v1/connections/{connection_id}")

    async def list_connections(self) -> list[dict]:
        """Retrieve all available connections."""
        return await self._request("get", "/api/v1/connections")

    async def update_connection(self, connection_id: str, payload: dict) -> dict:
        """Update a connection."""
        return await self._request(
            "patch", f"/api/v1/connections/{connection_id}", json=payload
        )

    async def test_connection(self, org_id: str, connection_id: str) -> dict:
        """Test a specific connection by org_id and connection_id."""
        return await self._request(
            "get", f"/api/v1/test-connection/{org_id}/{connection_id}",
            timeout=10,
        )

    async def close(self):
        """Gracefully close the HTTP client."""
        await self.client.close()

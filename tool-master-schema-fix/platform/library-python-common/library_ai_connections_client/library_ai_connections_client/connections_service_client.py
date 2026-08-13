"""Unified Connections Service Client for Service-AI-Connections API."""

from httpx import HTTPStatusError, RequestError, TimeoutException
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from library_ai_connections_client.core.config import settings


class ConnectionsServiceUnavailable(Exception):
    """Raised when the connections service is unavailable."""

    pass


class ConnectionsServiceClient:
    """Unified async client for communicating with the Service-AI-Connections API."""

    def __init__(self, base_url: str | None = None):
        """Initialize the client.

        Args:
            base_url: Optional explicit service URL. When omitted, the library
                falls back to its environment-backed settings for compatibility.
        """
        self.logger = setup_logging()
        resolved_base_url = (
            settings.CONNECTIONS_SERVICE_URL if base_url is None else base_url
        )
        self.client = APIClient(base_url=resolved_base_url)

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

    async def list_connections(
        self,
        *,
        page: int | None = None,
        page_size: int | None = None,
        sort_by: str | None = None,
        sort_direction: str | None = None,
        size: int | None = None,
    ) -> list[dict]:
        """Retrieve connections with optional backend-specific paging controls."""
        params = {
            key: value
            for key, value in {
                "page": page,
                "page_size": page_size,
                "sort_by": sort_by,
                "sort_direction": sort_direction,
                "size": size,
            }.items()
            if value is not None
        }
        kwargs = {"params": params} if params else {}
        return await self._request("get", "/api/v1/connections", **kwargs)

    async def update_connection(self, connection_id: str, payload: dict) -> dict:
        """Update a connection."""
        return await self._request(
            "put", f"/api/v1/connections/{connection_id}", data=payload
        )

    async def update_last_processed_at(
        self,
        connection_id: str,
        last_processed_at: str,
    ) -> dict:
        """Update a connection's last processed timestamp."""
        return await self._request(
            "patch",
            f"/api/v1/connections/{connection_id}/last-processed-at",
            data={"last_processed_at": last_processed_at},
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

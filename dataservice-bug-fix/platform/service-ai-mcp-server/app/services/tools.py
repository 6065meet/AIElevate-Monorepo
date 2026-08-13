"""Async service for interacting with the Service-AI-Tools."""

import httpx
from httpx import HTTPStatusError, RequestError, TimeoutException
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings


class ToolsServiceUnavailable(Exception):
    """Raised when the tools service is unreachable."""

    pass


class ToolsServiceClient:
    """Async client for communicating with the Service-AI-Tools API."""

    def __init__(self):
        """Initialize the ToolsServiceClient with a shared async API client."""
        self.logger = setup_logging("service-ai-mcp-server")
        self.client = APIClient(base_url=settings.TOOLS_SERVICE_URL)

    async def _request(self, method: str, endpoint: str, **kwargs):
        """Request Helper."""
        try:
            self.logger.debug(f"{method.upper()} {endpoint} | Payload: {kwargs}")
            http_method = getattr(self.client, method)
            response = await http_method(endpoint, **kwargs)
            self.logger.debug(f"Response status: {response.status_code}")
            return response.json()
        except (TimeoutException, RequestError) as ex:
            self.logger.error(f"Tools service request failed: {ex}")
            raise ToolsServiceUnavailable(f"Failed to contact {endpoint}") from ex
        except HTTPStatusError as he:
            self.logger.error(
                f"HTTP error on {method.upper()} {endpoint}: {he.response.text}"
            )
            raise

    async def export_tools(self) -> dict:
        """Export all tool definitions intended for MCP."""
        try:
            response = await self._request("get", "/api/v1/tools/export")
            return response
        except httpx.HTTPStatusError as e:
            self.logger.error(
                f"HTTP error when trying to export tools:\
                    {e.response.status_code} - {e.response.text}"
            )
        except httpx.RequestError as e:
            self.logger.error(
                f"Network error when trying to reach tools service: {str(e)}"
            )
        except Exception as e:
            self.logger.exception(f"Unexpected error while exporting tools: {str(e)}")

        # Return an empty structure to keep downstream code from breaking
        return {"tools": []}

    async def close(self):
        """Gracefully close the HTTP client."""
        await self.client.close()

"""Unified Data Service Client for Service-AI-Data API."""

from httpx import HTTPStatusError, RequestError, TimeoutException
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging
from library_ai_data_client.core.config import settings


class DataServiceUnavailable(Exception):
    """Raised when data service is unavailable due to connection or timeout errors."""

    pass


class DataServiceClient:
    """Unified async client for communicating with the Service-AI-Data API."""

    def __init__(self):
        self.logger = setup_logging()
        self.client = APIClient(base_url=settings.DATA_SERVICE_URL)

    async def _request(self, method: str, endpoint: str, **kwargs):
        try:
            self.logger.debug(f"{method.upper()} {endpoint} | Payload: {kwargs}")
            http_method = getattr(self.client, method)
            response = await http_method(endpoint, **kwargs)
            self.logger.debug(f"Response status: {response.status_code}")
            return response.json()
        except (TimeoutException, RequestError) as ex:
            self.logger.error(f"Data service request failed: {ex}")
            raise DataServiceUnavailable(f"Failed to contact {endpoint}") from ex
        except HTTPStatusError as he:
            self.logger.error(
                f"HTTP error on {method.upper()} {endpoint}: {he.response.text}"
            )
            raise

    # Core Document Operations
    async def get_all_indices(self):
        return await self._request("get", "/api/v1/data/indices")

    async def get_all_docs(self, index: str, size: int = 20):
        return await self._request(
            "get", f"/api/v1/data/indices/{index}/docs?size={size}"
        )

    async def get_doc_properties(self, index: str, doc_id: str):
        return await self._request("get", f"/api/v1/data/indices/{index}/docs/{doc_id}")

    async def create_document(self, index: str, document_body: dict):
        return await self._request(
            "post",
            f"/api/v1/data/indices/{index}",
            data={"document_body": document_body},
        )

    async def update_document(self, index: str, doc_id: str, document_body: dict):
        return await self._request(
            "put",
            f"/api/v1/data/indices/{index}/{doc_id}",
            data=document_body,
        )

    async def delete_document(self, index: str, doc_id: str):
        return await self._request("delete", f"/api/v1/data/indices/{index}/{doc_id}")

    # Search Operations
    async def search_docs(self, index: str, query_body: dict):
        return await self._request(
            "post", f"/api/v1/data/indices/{index}/search", data=query_body
        )

    async def search_field(self, index: str, field_request: dict):
        return await self._request(
            "post",
            f"/api/v1/data/indices/{index}/search/field",
            data=field_request,
        )

    # Bulk Operations
    async def bulk_create(self, index: str, documents: list[dict]):
        return await self._request(
            "post",
            f"/api/v1/data/indices/{index}/docs/bulk",
            data=documents,
        )

    async def bulk_update_documents(self, index: str, documents: list[dict]):
        return await self._request(
            "put",
            f"/api/v1/data/indices/{index}/docs/bulk",
            data=documents,
        )

    async def bulk_delete_documents(self, index: str, doc_ids: list[str]):
        return await self._request(
            "delete",
            f"/api/v1/data/indices/{index}/docs/bulk",
            data={"doc_ids": doc_ids},
        )

    # Query Operations
    async def delete_by_query(self, index: str, query_body: dict, refresh: bool = True):
        refresh_str = "true" if refresh else "false"
        endpoint = (
            f"/api/v1/data/indices/{index}/docs/delete-by-query?refresh={refresh_str}"
        )
        return await self._request("post", endpoint, data=query_body)

    async def update_by_query(self, index: str, query_body: dict, refresh: bool = True):
        refresh_str = "true" if refresh else "false"
        endpoint = (
            f"/api/v1/data/indices/{index}/docs/update-by-query?refresh={refresh_str}"
        )
        return await self._request("post", endpoint, data=query_body)

    # Metadata Operations
    async def get_index_mapping(self, index: str):
        return await self._request("get", f"/api/v1/data/indices/{index}/mapping")

    # SQL Operations
    async def execute_sql(
        self,
        connection_id: str,
        sql: str,
        params: dict | None = None,
        limit: int = 5000,
        timeout_ms: int = 10000,
    ) -> dict:
        """Execute a SQL query against a database connection.

        Args:
            connection_id: Database connection identifier.
            sql: SQL query string to execute.
            params: Optional query parameters.
            limit: Maximum number of rows to return (default: 5000).
            timeout_ms: Query timeout in milliseconds (default: 10000).

        Returns:
            Dictionary containing:
                - rowcount: Number of rows returned
                - columns: List of column names
                - rows: List of row dictionaries
                - truncated: Whether results were truncated

        """
        payload = {
            "connection_id": connection_id,
            "sql": sql,
            "limit": limit,
            "timeout_ms": timeout_ms,
        }
        if params:
            payload["params"] = params

        return await self._request("post", "/api/v1/sql/run", data=payload)

    async def close(self):
        await self.client.close()

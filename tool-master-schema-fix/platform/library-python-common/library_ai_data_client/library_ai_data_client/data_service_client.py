"""Unified Data Service Client for Service-AI-Data API."""

import json
from typing import Optional

from httpx import HTTPStatusError, RequestError, TimeoutException, USE_CLIENT_DEFAULT
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging
from library_ai_data_client.core.config import settings


class DataServiceUnavailable(Exception):
    """Raised when data service is unavailable due to connection or timeout errors."""

    pass


class DataServiceClient:
    """Unified async client for communicating with the Service-AI-Data API."""

    def __init__(self, timeout: Optional[int] = USE_CLIENT_DEFAULT):
        self.logger = setup_logging()
        self.client = APIClient(base_url=settings.DATA_SERVICE_URL)
        self.timeout = timeout

    @staticmethod
    def _summarize_http_error_response(response) -> str:
        """Return a compact error summary without double-serializing JSON."""
        try:
            payload = response.json()
        except Exception:  # noqa: BLE001
            text = getattr(response, "text", "")
            return text if len(text) <= 500 else f"{text[:497]}..."

        detail = payload.get("detail") if isinstance(payload, dict) else None
        if detail is not None:
            try:
                return json.dumps({"detail": detail}, ensure_ascii=False)
            except Exception:  # noqa: BLE001
                return str(detail)

        try:
            return json.dumps(payload, ensure_ascii=False)
        except Exception:  # noqa: BLE001
            return str(payload)

    async def _request(
        self,
        method: str,
        endpoint: str,
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
        **kwargs,
    ):
        request_timeout = self.timeout if timeout is USE_CLIENT_DEFAULT else timeout
        try:
            self.logger.debug(f"{method.upper()} {endpoint} | Payload: {kwargs}")
            http_method = getattr(self.client, method)
            response = await http_method(endpoint, timeout=request_timeout, **kwargs)
            self.logger.debug(f"Response status: {response.status_code}")
            return response.json()
        except (TimeoutException, RequestError) as ex:
            self.logger.error(f"Data service request failed: {ex}")
            raise DataServiceUnavailable(f"Failed to contact {endpoint}") from ex
        except HTTPStatusError as he:
            self.logger.error(
                "HTTP error on %s %s status=%s response=%s",
                method.upper(),
                endpoint,
                he.response.status_code,
                self._summarize_http_error_response(he.response),
            )
            raise

    # Core Document Operations
    async def get_all_indices(self, *, timeout: Optional[int] = USE_CLIENT_DEFAULT):
        return await self._request("get", "/api/v1/data/indices", timeout=timeout)

    async def get_all_docs(
        self, index: str, size: int = 20, *, timeout: Optional[int] = USE_CLIENT_DEFAULT
    ):
        return await self._request(
            "get",
            f"/api/v1/data/indices/{index}/docs?size={size}",
            timeout=timeout,
        )

    async def get_doc_properties(
        self, index: str, doc_id: str, *, timeout: Optional[int] = USE_CLIENT_DEFAULT
    ):
        return await self._request(
            "get",
            f"/api/v1/data/indices/{index}/docs/{doc_id}",
            timeout=timeout,
        )

    async def create_document(
        self,
        index: str,
        document_body: dict,
        refresh: bool = True,
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ):
        refresh_str = "true" if refresh else "false"
        return await self._request(
            "post",
            f"/api/v1/data/indices/{index}?refresh={refresh_str}",
            data={"document_body": document_body},
            timeout=timeout,
        )

    async def update_document(
        self,
        index: str,
        doc_id: str,
        document_body: dict,
        refresh: bool = True,
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ):
        refresh_str = "true" if refresh else "false"
        return await self._request(
            "put",
            f"/api/v1/data/indices/{index}/{doc_id}?refresh={refresh_str}",
            data=document_body,
            timeout=timeout,
        )

    async def delete_document(
        self, index: str, doc_id: str, *, timeout: Optional[int] = USE_CLIENT_DEFAULT
    ):
        return await self._request(
            "delete", f"/api/v1/data/indices/{index}/{doc_id}", timeout=timeout
        )

    # Search Operations
    async def search_docs(
        self,
        index: str,
        query_body: dict,
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ):
        return await self._request(
            "post",
            f"/api/v1/data/indices/{index}/search",
            data=query_body,
            timeout=timeout,
        )

    async def search_field(
        self,
        index: str,
        field_request: dict,
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ):
        return await self._request(
            "post",
            f"/api/v1/data/indices/{index}/search/field",
            data=field_request,
            timeout=timeout,
        )

    # Bulk Operations
    async def bulk_create(
        self,
        index: str,
        documents: list[dict],
        refresh: bool = True,
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ):
        refresh_str = "true" if refresh else "false"
        return await self._request(
            "post",
            f"/api/v1/data/indices/{index}/docs/bulk?refresh={refresh_str}",
            data=documents,
            timeout=timeout,
        )

    async def bulk_update_documents(
        self,
        index: str,
        documents: list[dict],
        refresh: bool = True,
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ):
        refresh_str = "true" if refresh else "false"
        return await self._request(
            "put",
            f"/api/v1/data/indices/{index}/docs/bulk?refresh={refresh_str}",
            data=documents,
            timeout=timeout,
        )

    async def bulk_delete_documents(
        self,
        index: str,
        doc_ids: list[str],
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ):
        return await self._request(
            "delete",
            f"/api/v1/data/indices/{index}/docs/bulk",
            data={"doc_ids": doc_ids},
            timeout=timeout,
        )

    # Query Operations
    async def delete_by_query(
        self,
        index: str,
        query_body: dict,
        refresh: bool = True,
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ):
        refresh_str = "true" if refresh else "false"
        endpoint = (
            f"/api/v1/data/indices/{index}/docs/delete-by-query?refresh={refresh_str}"
        )
        return await self._request("post", endpoint, data=query_body, timeout=timeout)

    async def update_by_query(
        self,
        index: str,
        query_body: dict,
        refresh: bool = True,
        *,
        timeout: Optional[int] = USE_CLIENT_DEFAULT,
    ):
        refresh_str = "true" if refresh else "false"
        endpoint = (
            f"/api/v1/data/indices/{index}/docs/update-by-query?refresh={refresh_str}"
        )
        return await self._request("post", endpoint, data=query_body, timeout=timeout)

    # Metadata Operations
    async def get_index_mapping(
        self, index: str, *, timeout: Optional[int] = USE_CLIENT_DEFAULT
    ):
        return await self._request(
            "get", f"/api/v1/data/indices/{index}/mapping", timeout=timeout
        )

    # Service Readiness
    async def get_setup_status(
        self, *, timeout: Optional[int] = USE_CLIENT_DEFAULT
    ) -> dict:
        """Return the product-setup status from the data service.

        This endpoint bypasses the bootstrap middleware and always returns 200,
        making it safe to call before bootstrap is complete.  Use it to check
        ``elastic_connected`` and ``bootstrap_status`` before dispatching work.
        """
        return await self._request(
            "get", "/api/v1/product-setup/status", timeout=timeout
        )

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

"""Client for service-ai-relational-data generic table endpoints."""

import json
from typing import Any

from httpx import HTTPStatusError, RequestError, TimeoutException, USE_CLIENT_DEFAULT
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from library_ai_relational_data_client.core.config import settings


class RelationalDataServiceUnavailable(Exception):
    """Raised when relational data service is unavailable."""


class RelationalDataServiceClient:
    """Async client for service-ai-relational-data table APIs."""

    def __init__(self, base_url: str | None = None, timeout=USE_CLIENT_DEFAULT):
        self.logger = setup_logging()
        resolved_base_url = (
            settings.RELATIONAL_DATA_SERVICE_URL if base_url is None else base_url
        )
        self.client = APIClient(base_url=resolved_base_url)
        self.timeout = timeout

    @staticmethod
    def _summarize_http_error_response(response) -> str:
        """Return a compact error summary."""
        try:
            payload = response.json()
        except Exception:  # noqa: BLE001
            text = getattr(response, "text", "")
            return text if len(text) <= 500 else f"{text[:497]}..."

        try:
            return json.dumps(payload, ensure_ascii=False)
        except Exception:  # noqa: BLE001
            return str(payload)

    async def _request(
        self,
        method: str,
        endpoint: str,
        *,
        timeout=USE_CLIENT_DEFAULT,
        **kwargs,
    ) -> Any:
        request_timeout = self.timeout if timeout is USE_CLIENT_DEFAULT else timeout
        try:
            self.logger.debug("%s %s | Payload: %s", method.upper(), endpoint, kwargs)
            http_method = getattr(self.client, method)
            response = await http_method(endpoint, timeout=request_timeout, **kwargs)
            if response.status_code == 204:
                return None
            return response.json()
        except (TimeoutException, RequestError) as exc:
            self.logger.error("Relational data service request failed: %s", exc)
            raise RelationalDataServiceUnavailable(
                f"Failed to contact {endpoint}"
            ) from exc
        except HTTPStatusError as exc:
            self.logger.error(
                "HTTP error on %s %s status=%s response=%s",
                method.upper(),
                endpoint,
                exc.response.status_code,
                self._summarize_http_error_response(exc.response),
            )
            raise

    async def list_rows(
        self,
        table: str,
        page: int = 1,
        page_size: int = 50,
        *,
        timeout=USE_CLIENT_DEFAULT,
    ) -> dict:
        """Return a paginated list of rows."""
        return await self._request(
            "get",
            f"/api/v1/tables/{table}?page={page}&page_size={page_size}",
            timeout=timeout,
        )

    async def get_status(self, *, timeout=USE_CLIENT_DEFAULT) -> dict:
        """Return service-ai-relational-data readiness status."""
        return await self._request("get", "/api/v1/status", timeout=timeout)

    async def query_table(
        self,
        table: str,
        filters: list[dict] | None = None,
        joins: list[str] | None = None,
        order_by: list[dict] | None = None,
        page: int = 1,
        page_size: int = 50,
        select: list[str] | None = None,
        *,
        timeout=USE_CLIENT_DEFAULT,
    ) -> dict:
        """Run a filtered, sorted, paginated query."""
        payload = {
            "filters": filters or [],
            "joins": joins or [],
            "order_by": order_by or [],
            "page": page,
            "page_size": page_size,
        }
        if select is not None:
            payload["select"] = select
        return await self._request(
            "post",
            f"/api/v1/tables/{table}/query",
            data=payload,
            timeout=timeout,
        )

    async def get_row(
        self,
        table: str,
        row_id: str,
        joins: list[str] | None = None,
        *,
        timeout=USE_CLIENT_DEFAULT,
    ) -> dict:
        """Fetch one row by ID."""
        endpoint = f"/api/v1/tables/{table}/{row_id}"
        if joins:
            endpoint = f"{endpoint}?joins={','.join(joins)}"
        return await self._request("get", endpoint, timeout=timeout)

    async def create_row(
        self, table: str, data: dict, *, timeout=USE_CLIENT_DEFAULT
    ) -> dict:
        """Create one row."""
        return await self._request(
            "post", f"/api/v1/tables/{table}", data={"data": data}, timeout=timeout
        )

    async def update_row(
        self, table: str, row_id: str, data: dict, *, timeout=USE_CLIENT_DEFAULT
    ) -> dict:
        """Partially update one row."""
        return await self._request(
            "put",
            f"/api/v1/tables/{table}/{row_id}",
            data={"data": data},
            timeout=timeout,
        )

    async def upsert_row(
        self, table: str, row_id: str, data: dict, *, timeout=USE_CLIENT_DEFAULT
    ) -> dict:
        """Insert or update one row by ID."""
        return await self._request(
            "post",
            f"/api/v1/tables/{table}/upsert",
            data={"id": row_id, "data": data},
            timeout=timeout,
        )

    async def delete_row(
        self, table: str, row_id: str, *, timeout=USE_CLIENT_DEFAULT
    ) -> None:
        """Delete one row by ID."""
        return await self._request(
            "delete", f"/api/v1/tables/{table}/{row_id}", timeout=timeout
        )

    async def bulk_create(
        self, table: str, rows: list[dict], *, timeout=USE_CLIENT_DEFAULT
    ) -> dict:
        """Create multiple rows."""
        return await self._request(
            "post",
            f"/api/v1/tables/{table}/bulk",
            data={"rows": rows},
            timeout=timeout,
        )

    async def bulk_delete(
        self, table: str, ids: list[str], *, timeout=USE_CLIENT_DEFAULT
    ) -> dict:
        """Delete multiple rows by their IDs."""
        return await self._request(
            "delete",
            f"/api/v1/tables/{table}/bulk",
            data={"ids": ids},
            timeout=timeout,
        )

    async def execute_transaction(
        self, operations: list[dict], *, timeout=USE_CLIENT_DEFAULT
    ) -> dict:
        """Execute multiple relational operations atomically."""
        return await self._request(
            "post",
            "/api/v1/transactions",
            data={"operations": operations},
            timeout=timeout,
        )

    async def close(self) -> None:
        """Close the underlying HTTP client."""
        await self.client.close()

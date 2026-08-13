"""Storage adapters for connection-manager persistence backends."""

from __future__ import annotations

import datetime

import httpx
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_relational_data_client import RelationalDataServiceClient

from app.managers.exceptions import OrganizationNotFoundException


class ElasticsearchConnectionStore:
    """Raw Elasticsearch-backed connection storage via service-ai-data."""

    def __init__(
        self,
        data_client: DataServiceClient,
        index_name: str,
        organization_index_name: str,
    ) -> None:
        """Initialize with the ES data client and index names."""
        self.data = data_client
        self.index_name = index_name
        self.organization_index_name = organization_index_name

    async def create_connection(self, data: dict, org_id: str | None = None) -> str:
        """Create a connection and return its document ID."""
        response = await self.data.create_document(self.index_name, data)
        return response["doc_id"]

    async def get_connection(self, connection_id: str) -> dict:
        """Fetch one connection in the ES document envelope."""
        raw_doc = await self.data.get_doc_properties(self.index_name, connection_id)
        return {"id": connection_id, "properties": raw_doc["properties"]}

    async def get_connections_by_ids(self, ids: list[str]) -> list[dict]:
        """Fetch raw ES connection documents for the given IDs in one query.

        Uses an `ids` query with `size` bound to the number of requested IDs so
        the result can never be truncated by a default page size.
        """
        if not ids:
            return []
        query_body = {"query": {"ids": {"values": ids}}, "size": len(ids)}
        raw_response = await self.data.search_docs(self.index_name, query_body)
        if isinstance(raw_response, dict) and "hits" in raw_response:
            return raw_response["hits"].get("hits", [])
        return []

    async def list_connections(
        self, *, size: int, sort_by: str = "created_at", sort_direction: str = "desc"
    ) -> list[dict]:
        """List raw ES connection documents."""
        query_body = {
            "query": {"match_all": {}},
            "size": size,
            "sort": [{sort_by: {"order": sort_direction}}],
        }
        raw_response = await self.data.search_docs(self.index_name, query_body)
        if isinstance(raw_response, dict) and "hits" in raw_response:
            return raw_response["hits"].get("hits", [])
        return []

    async def list_connection_settings(self, index_name: str, size: int) -> list[dict]:
        """List connection configuration settings from Elasticsearch."""
        raw_response = await self.data.get_all_docs(index_name, size)
        if isinstance(raw_response, dict) and "docs" in raw_response:
            return raw_response["docs"]
        return raw_response

    async def update_connection(
        self, connection_id: str, data: dict, org_id: str | None = None
    ) -> None:
        """Update one connection document."""
        await self.data.update_document(self.index_name, connection_id, data)

    async def delete_connection(self, connection_id: str) -> None:
        """Delete one connection document."""
        await self.data.delete_document(self.index_name, connection_id)

    async def get_organization(self, org_id: str) -> dict:
        """Fetch an organization document."""
        return await self.data.get_doc_properties(self.organization_index_name, org_id)

    async def update_organization_status(self, org_id: str, status: str) -> None:
        """Update organization health status."""
        await self.data.update_document(
            self.organization_index_name, org_id, {"status": status}
        )

    async def update_connection_error(
        self, connection_id: str, error: str | None, updated_at: str
    ) -> None:
        """Set or clear the connection error field."""
        await self.data.update_document(
            self.index_name,
            connection_id,
            {"updated_at": updated_at, "error": error},
        )


class RelationalConnectionStore:
    """PostgreSQL-backed connection storage via service-ai-relational-data."""

    connection_table = "connection"
    organization_table = "organization"
    organization_connection_table = "organization_connection"

    def __init__(self, client: RelationalDataServiceClient) -> None:
        """Initialize with the relational data client."""
        self.client = client

    @staticmethod
    def _row_to_connection_doc(row: dict) -> dict:
        data = dict(row.get("data") or {})
        row_id = str(row["id"])
        return {"id": row_id, "properties": data}

    @staticmethod
    def _connection_item(item: dict) -> dict:
        data = dict(item.get("data") or item)
        row_id = item.get("id") or data.get("id")
        if row_id is not None:
            data["id"] = str(row_id)
        return data

    async def create_connection(self, data: dict, org_id: str | None = None) -> str:
        """Create a relational connection and optional organization bridge."""
        if not org_id:
            response = await self.client.create_row(self.connection_table, data)
            return str(response["id"])

        await self.validate_organization(org_id)
        response = await self.client.execute_transaction(
            [
                {
                    "operation": "create",
                    "table": self.connection_table,
                    "data": data,
                    "children": [
                        {
                            "operation": "create",
                            "table": self.organization_connection_table,
                            "relationship": "organizations",
                            "data": {"organization_id": org_id},
                        }
                    ],
                }
            ]
        )
        connection_row = next(
            row
            for row in response.get("rows", [])
            if row.get("table") == self.connection_table
        )
        return str(connection_row["id"])

    async def get_connection(self, connection_id: str) -> dict:
        """Fetch one relational connection."""
        row = await self.client.get_row(self.connection_table, connection_id)
        return self._row_to_connection_doc(row)

    async def get_connections_by_ids(self, ids: list[str]) -> list[dict]:
        """Fetch relational connections for the given IDs in one query.

        Uses an `in` filter with `page_size` bound to the number of requested
        IDs so a default page size can never truncate the result.
        """
        if not ids:
            return []
        response = await self.client.query_table(
            self.connection_table,
            filters=[{"field": "id", "operator": "in", "value": ids}],
            page=1,
            page_size=len(ids),
        )
        return [self._connection_item(item) for item in response.get("items", [])]

    async def list_connections(
        self,
        *,
        page: int,
        page_size: int,
        sort_by: str,
        sort_direction: str,
    ) -> list[dict]:
        """List relational connections."""
        response = await self.client.query_table(
            self.connection_table,
            order_by=[{"field": sort_by, "direction": sort_direction}],
            page=page,
            page_size=page_size,
        )
        return [self._connection_item(item) for item in response.get("items", [])]

    async def list_connection_settings(self, size: int) -> list[dict]:
        """List connection configuration settings from relational-data."""
        response = await self.client.list_rows(
            "connection_configuration", page=1, page_size=size
        )
        return [dict(item) for item in response.get("items", [])]

    async def update_connection(
        self, connection_id: str, data: dict, org_id: str | None = None
    ) -> None:
        """Update one relational connection and optional bridge."""
        if not org_id:
            await self.client.update_row(self.connection_table, connection_id, data)
            return

        await self.validate_organization(org_id)
        if await self.has_organization_connection(org_id, connection_id):
            await self.client.update_row(self.connection_table, connection_id, data)
            return

        await self.client.execute_transaction(
            [
                {
                    "operation": "update",
                    "table": self.connection_table,
                    "id": connection_id,
                    "data": data,
                    "children": [
                        {
                            "operation": "create",
                            "table": self.organization_connection_table,
                            "relationship": "organizations",
                            "data": {"organization_id": org_id},
                        }
                    ],
                }
            ]
        )

    async def delete_connection(self, connection_id: str) -> None:
        """Delete one relational connection."""
        await self.client.delete_row(self.connection_table, connection_id)

    async def get_organization(self, org_id: str) -> dict:
        """Fetch one organization."""
        return await self.client.get_row(self.organization_table, org_id)

    async def update_organization_status(self, org_id: str, status: str) -> None:
        """Update organization health status."""
        await self.client.update_row(
            self.organization_table, org_id, {"status": status}
        )

    async def update_connection_error(
        self, connection_id: str, error: str | None, updated_at: str
    ) -> None:
        """Set or clear the connection error field."""
        await self.client.update_row(
            self.connection_table,
            connection_id,
            {"updated_at": updated_at, "error": error},
        )

    async def ensure_organization_connection(
        self, org_id: str, connection_id: str
    ) -> None:
        """Create the organization-connection bridge when absent."""
        if await self.has_organization_connection(org_id, connection_id):
            return

        await self.client.create_row(
            self.organization_connection_table,
            {"organization_id": org_id, "connection_id": connection_id},
        )

    async def has_organization_connection(
        self, org_id: str, connection_id: str
    ) -> bool:
        """Return whether an organization-connection bridge already exists."""
        response = await self.client.query_table(
            self.organization_connection_table,
            filters=[
                {"field": "organization_id", "operator": "eq", "value": org_id},
                {"field": "connection_id", "operator": "eq", "value": connection_id},
            ],
            page=1,
            page_size=1,
        )
        return response.get("total", 0) > 0 or bool(response.get("items"))

    async def validate_organization(self, org_id: str) -> None:
        """Raise a not-found error when an organization cannot be referenced."""
        try:
            await self.client.get_row(self.organization_table, org_id)
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code in {404, 422}:
                raise OrganizationNotFoundException(
                    f"Organization {org_id} not found"
                ) from exc
            raise


def now_utc_iso() -> str:
    """Return an ISO timestamp suitable for persisted update fields."""
    return datetime.datetime.now(datetime.timezone.utc).isoformat()

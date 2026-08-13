"""Organization and connection lookup helpers."""

from __future__ import annotations

import asyncio
from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging
from library_ai_relational_data_client import RelationalDataServiceClient

from app.services.backend import use_relational_db

logger = setup_logging(__name__)


class OrganizationManager:
    """Read organization connection metadata from data service indices."""

    def __init__(
        self,
        data_service: DataServiceClient,
        relational_client: RelationalDataServiceClient | None = None,
    ) -> None:
        """Initialize around the data service client."""
        self._data_service = data_service
        self._relational_client = relational_client

    async def _use_relational(self) -> bool:
        """Return True when the relational DB rollout flag is enabled."""
        return await use_relational_db()

    async def list_candidate_connections(self) -> list[dict[str, Any]]:
        """Fetch denied-claims candidate organization connections."""
        if await self._use_relational():
            return await self._list_candidate_connections_relational()

        connections = []
        page_size = 1000
        from_index = 0
        logger.info(
            "Fetching denied-claims candidate organizations with page_size=%s",
            page_size,
        )

        while True:
            query = {
                "_source": ["connection_id", "notes", "created_at"],
                "size": page_size,
                "from": from_index,
                "query": {"match_all": {}},
                "sort": [{"created_at": {"order": "asc"}}],
            }

            response = await self._data_service.search_docs("organizations", query)
            hits = response.get("hits", {}).get("hits", [])
            total_hits = response.get("hits", {}).get("total", {}).get("value", 0)
            logger.info(
                "Fetched organization candidate page: from=%s hits=%s total=%s",
                from_index,
                len(hits),
                total_hits,
            )

            if not hits:
                break

            for hit in hits:
                connection_id = hit["_source"].get("connection_id")
                if not connection_id:
                    logger.info(
                        "[org_id:%s] Skipping candidate without connection_id",
                        hit.get("_id"),
                    )
                    continue

                connection_details = await self.get_connection_details(connection_id)
                connection = {
                    "org_id": hit["_id"],
                    "connection_id": connection_id,
                    "is_notes": hit["_source"].get("notes", False),
                    "frequency": connection_details.get("frequency"),
                    "last_processed_at": connection_details.get("last_processed_at"),
                }
                if hit["_source"].get("created_at") is not None:
                    connection["created_at"] = hit["_source"].get("created_at")
                connections.append(connection)

            from_index += len(hits)
            if from_index >= total_hits:
                break

            await asyncio.sleep(0.1)

        logger.info(
            "Finished fetching denied-claims candidates: connections=%s",
            len(connections),
        )
        return connections

    async def _list_candidate_connections_relational(self) -> list[dict[str, Any]]:
        if self._relational_client is None:
            logger.warning("Relational data client unavailable for organization lookup")
            return []

        connections: list[dict[str, Any]] = []
        page = 1
        page_size = 1000
        while True:
            response = await self._relational_client.query_table(
                "organization_connection",
                joins=["organization", "connection"],
                page=page,
                page_size=page_size,
            )
            items = response.get("items", [])
            if not items:
                break
            for item in items:
                connection = self._candidate_from_bridge_item(item)
                if connection is not None:
                    connections.append(connection)
            if page >= int(response.get("total_pages", 1)):
                break
            page += 1
            await asyncio.sleep(0.1)
        return connections

    @staticmethod
    def _candidate_from_bridge_item(item: dict[str, Any]) -> dict[str, Any] | None:
        data = item.get("data") or item
        organization = data.get("organization") or {}
        connection = data.get("connection") or {}
        organization_id = data.get("organization_id") or organization.get("id")
        connection_id = data.get("connection_id") or connection.get("id")
        if not organization_id or not connection_id:
            return None
        candidate = {
            "org_id": str(organization_id),
            "connection_id": str(connection_id),
            "is_notes": bool(organization.get("notes", False)),
            "frequency": connection.get("frequency"),
            "last_processed_at": connection.get("last_processed_at"),
        }
        if organization.get("created_at") is not None:
            candidate["created_at"] = organization.get("created_at")
        return candidate

    async def get_connection_details(self, connection_id: str) -> dict[str, Any]:
        """Get connection details by searching the connections index."""
        if await self._use_relational():
            return await self._get_connection_details_relational(connection_id)

        try:
            query = {"query": {"term": {"_id": connection_id}}}
            response = await self._data_service.search_docs("connections", query)
            hits = response.get("hits", {}).get("hits", [])
            if hits:
                return hits[0].get("_source", {})
            logger.info(
                "No connection details found for connection_id=%s",
                connection_id,
            )
            return {}
        except Exception as e:  # noqa: BLE001
            logger.warning(
                "Error fetching connection details for %s: %s",
                connection_id,
                e,
            )
            return {}

    async def _get_connection_details_relational(
        self, connection_id: str
    ) -> dict[str, Any]:
        if self._relational_client is None:
            return {}
        try:
            row = await self._relational_client.get_row("connection", connection_id)
            return dict(row.get("data") or {})
        except Exception as e:  # noqa: BLE001
            logger.warning(
                "Error fetching relational connection details for %s: %s",
                connection_id,
                e,
            )
            return {}

    async def get_connection_by_org_id(self, org_id: str) -> dict[str, Any] | None:
        """Fetch one organization and its connection details by organization ID."""
        result = await self.lookup_connection_by_org_id(org_id)
        return result["connection"]

    async def lookup_connection_by_org_id(self, org_id: str) -> dict[str, Any]:
        """Fetch one organization connection and return a precise lookup result."""
        if await self._use_relational():
            return await self._lookup_connection_by_org_id_relational(org_id)

        try:
            query = {"query": {"term": {"_id": org_id}}, "size": 1}
            response = await self._data_service.search_docs("organizations", query)
            hits = response.get("hits", {}).get("hits", [])
            if not hits:
                logger.info("[org_id:%s] Organization not found", org_id)
                return {"connection": None, "reason": "not_found"}

            hit = hits[0]
            connection_id = hit["_source"].get("connection_id")
            if not connection_id:
                logger.info("[org_id:%s] Organization has no connection_id", org_id)
                return {"connection": None, "reason": "missing_connection"}

            connection_details = await self.get_connection_details(connection_id)
            connection = {
                "org_id": hit["_id"],
                "connection_id": connection_id,
                "is_notes": hit["_source"].get("notes", False),
                "frequency": connection_details.get("frequency"),
                "last_processed_at": connection_details.get("last_processed_at"),
            }
            if hit["_source"].get("created_at") is not None:
                connection["created_at"] = hit["_source"].get("created_at")
            return {
                "connection": connection,
                "reason": "found",
            }
        except Exception as e:  # noqa: BLE001
            logger.error(
                "[org_id:%s] Failed to fetch connection details: %s",
                org_id,
                e,
            )
            return {"connection": None, "reason": "lookup_failed"}

    async def _lookup_connection_by_org_id_relational(
        self, org_id: str
    ) -> dict[str, Any]:
        if self._relational_client is None:
            return {"connection": None, "reason": "lookup_failed"}
        try:
            response = await self._relational_client.query_table(
                "organization_connection",
                filters=[
                    {"field": "organization_id", "operator": "eq", "value": org_id}
                ],
                joins=["organization", "connection"],
                page=1,
                page_size=1,
            )
            items = response.get("items", [])
            if not items:
                logger.info("[org_id:%s] Organization not found", org_id)
                return {"connection": None, "reason": "not_found"}
            connection = self._candidate_from_bridge_item(items[0])
            if connection is None:
                return {"connection": None, "reason": "missing_connection"}
            return {"connection": connection, "reason": "found"}
        except Exception as e:  # noqa: BLE001
            logger.error(
                "[org_id:%s] Failed to fetch relational connection details: %s",
                org_id,
                e,
            )
            return {"connection": None, "reason": "lookup_failed"}

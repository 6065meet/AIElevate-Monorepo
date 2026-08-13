"""Test and local-development doubles for the connections service client."""

from __future__ import annotations

from copy import deepcopy


class StubConnectionsServiceClient:
    """In-memory stand-in for ConnectionsServiceClient.

    The stub intentionally implements the small public surface used by platform
    services. Tests can seed it with connection dictionaries keyed by ``id``.
    """

    def __init__(self, connections: list[dict] | None = None) -> None:
        """Initialize with optional seeded connection records."""
        self._connections = {
            str(item["id"]): deepcopy(item)
            for item in connections or []
            if "id" in item
        }

    async def get_connection(self, connection_id: str) -> dict:
        """Return one seeded connection by ID."""
        try:
            return deepcopy(self._connections[str(connection_id)])
        except KeyError as exc:
            raise KeyError(f"Connection not found: {connection_id}") from exc

    async def list_connections(
        self,
        *,
        page: int | None = None,
        page_size: int | None = None,
        sort_by: str | None = None,
        sort_direction: str | None = None,
        size: int | None = None,
    ) -> list[dict]:
        """Return seeded connections with optional paging and sorting."""
        connections = [deepcopy(item) for item in self._connections.values()]
        if sort_by is not None:
            connections.sort(
                key=lambda item: (item.get(sort_by) is None, item.get(sort_by)),
                reverse=sort_direction == "desc",
            )
        if page is not None and page_size is not None:
            start = (page - 1) * page_size
            return connections[start : start + page_size]
        if size is not None:
            return connections[:size]
        return connections

    async def update_connection(self, connection_id: str, payload: dict) -> dict:
        """Merge a payload into one seeded connection."""
        current = await self.get_connection(connection_id)
        current.update(deepcopy(payload))
        self._connections[str(connection_id)] = current
        return deepcopy(current)

    async def test_connection(self, org_id: str, connection_id: str) -> dict:
        """Return a deterministic successful connection-test payload."""
        await self.get_connection(connection_id)
        return {"ok": True, "org_id": org_id, "connection_id": connection_id}

    async def close(self) -> None:
        """Match the real client's async close contract."""
        return None

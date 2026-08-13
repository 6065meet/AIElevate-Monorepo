"""Storage adapters for execution recording backends."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Protocol
from uuid import uuid4

from library_ai_data_client.data_service_client import DataServiceClient

from library_ai_executions.core.config import EXECUTION_STEPS_INDEX, EXECUTIONS_INDEX

if TYPE_CHECKING:
    from library_ai_relational_data_client import RelationalDataServiceClient


class ExecutionStorage(Protocol):
    """Protocol implemented by execution recorder storage backends."""

    async def create_execution(self, payload: dict[str, Any], refresh: bool) -> str:
        """Create an execution row/document and return its ID."""

    async def get_execution(self, execution_id: str) -> dict[str, Any] | None:
        """Return an execution payload by ID."""

    async def update_execution(
        self, execution_id: str, payload: dict[str, Any], refresh: bool
    ) -> None:
        """Patch an execution row/document."""

    async def create_step(self, payload: dict[str, Any], refresh: bool) -> str:
        """Create an execution step row/document and return its ID."""

    async def bulk_create_steps(
        self, payloads: list[dict[str, Any]], refresh: bool
    ) -> list[str]:
        """Create execution step rows/documents and return available IDs."""


class ElasticsearchExecutionStorage:
    """Elasticsearch-backed execution storage via service-ai-data."""

    def __init__(self, data_client: DataServiceClient) -> None:
        """Initialize with a data service client."""
        self.data_client = data_client

    async def create_execution(self, payload: dict[str, Any], refresh: bool) -> str:
        """Create an execution document."""
        result = await self.data_client.create_document(
            EXECUTIONS_INDEX, payload, refresh=refresh
        )
        return result.get("doc_id", "")

    async def get_execution(self, execution_id: str) -> dict[str, Any] | None:
        """Return an execution document payload by ID."""
        doc = await self.data_client.get_doc_properties(EXECUTIONS_INDEX, execution_id)
        properties = (doc or {}).get("properties")
        return properties if properties else None

    async def update_execution(
        self, execution_id: str, payload: dict[str, Any], refresh: bool
    ) -> None:
        """Patch an execution document."""
        await self.data_client.update_document(
            EXECUTIONS_INDEX, execution_id, payload, refresh=refresh
        )

    async def create_step(self, payload: dict[str, Any], refresh: bool) -> str:
        """Create an execution step document."""
        result = await self.data_client.create_document(
            EXECUTION_STEPS_INDEX, payload, refresh=refresh
        )
        return result.get("_id") or result.get("doc_id", "")

    async def bulk_create_steps(
        self, payloads: list[dict[str, Any]], refresh: bool
    ) -> list[str]:
        """Create execution step documents in bulk."""
        bulk_payload = [{"body": step} for step in payloads]
        await self.data_client.bulk_create(
            EXECUTION_STEPS_INDEX,
            bulk_payload,
            refresh=refresh,
        )
        return []


class RelationalExecutionStorage:
    """PostgreSQL-backed execution storage via service-ai-relational-data."""

    execution_table = "execution"
    execution_step_table = "execution_step"

    _EXECUTION_COLUMNS = {
        "id",
        "organization_id",
        "claim_id",
        "pipeline_name",
        "last_step_id",
        "nodes_passed",
        "last_step_name",
        "last_component_name",
        "status",
        "start_time",
        "end_time",
        "parent_execution_id",
        "root_execution_id",
        "errors",
    }
    _STEP_COLUMNS = {
        "execution_id",
        "organization_id",
        "claim_id",
        "pipeline_name",
        "step_uuid",
        "step_name",
        "component_name",
        "description",
        "status",
        "timestamp",
    }

    def __init__(self, client: RelationalDataServiceClient) -> None:
        """Initialize with a relational data service client."""
        self.client = client

    @classmethod
    def _row_payload(cls, row: dict[str, Any]) -> dict[str, Any]:
        data = dict(row.get("data") or row)
        row_id = str(row.get("id") or data.get("id"))
        payload = dict(data.get("payload") or {})
        if not payload:
            payload = {k: v for k, v in data.items() if k != "payload"}
        payload["id"] = row_id
        return payload

    @classmethod
    def _execution_row(cls, payload: dict[str, Any]) -> dict[str, Any]:
        if not payload.get("id"):
            payload["id"] = str(uuid4())
        row = {
            key: payload.get(key)
            for key in cls._EXECUTION_COLUMNS
            if key in payload
        }
        row["payload"] = payload
        return row

    @classmethod
    def _step_row(cls, payload: dict[str, Any]) -> dict[str, Any]:
        row = {key: payload.get(key) for key in cls._STEP_COLUMNS if key in payload}
        row["payload"] = payload
        return row

    async def create_execution(self, payload: dict[str, Any], refresh: bool) -> str:
        """Create an execution row."""
        response = await self.client.create_row(
            self.execution_table,
            self._execution_row(payload),
        )
        return str(response["id"])

    async def get_execution(self, execution_id: str) -> dict[str, Any] | None:
        """Return an execution row payload by ID."""
        row = await self.client.get_row(self.execution_table, execution_id)
        return self._row_payload(row)

    async def update_execution(
        self, execution_id: str, payload: dict[str, Any], refresh: bool
    ) -> None:
        """Patch an execution row."""
        if set(payload) == {"doc"} and isinstance(payload["doc"], dict):
            payload = payload["doc"]
        current = await self.get_execution(execution_id)
        merged_payload = {**(current or {}), **payload}
        merged_payload["id"] = execution_id
        await self.client.update_row(
            self.execution_table,
            execution_id,
            self._execution_row(merged_payload),
        )

    async def create_step(self, payload: dict[str, Any], refresh: bool) -> str:
        """Create an execution step row."""
        response = await self.client.create_row(
            self.execution_step_table,
            self._step_row(payload),
        )
        return str(response["id"])

    async def bulk_create_steps(
        self, payloads: list[dict[str, Any]], refresh: bool
    ) -> list[str]:
        """Create execution step rows in bulk."""
        response = await self.client.bulk_create(
            self.execution_step_table,
            [self._step_row(payload) for payload in payloads],
        )
        ids = response.get("ids") if isinstance(response, dict) else None
        return [str(row_id) for row_id in ids] if ids else []

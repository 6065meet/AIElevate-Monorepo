"""Execution read/update repositories for executor API paths."""

from __future__ import annotations

from typing import Any

from httpx import HTTPStatusError
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions.core.config import EXECUTION_STEPS_INDEX, EXECUTIONS_INDEX
from library_ai_relational_data_client import RelationalDataServiceClient


class ElasticsearchExecutionRepository:
    """Execution repository backed by service-ai-data/Elasticsearch."""

    def __init__(self, data_client: DataServiceClient) -> None:
        """Initialize with a data service client."""
        self.data_client = data_client

    async def list_executions(self, *, size: int) -> list[dict[str, Any]]:
        """Return all execution payloads sorted newest first."""
        response = await self.data_client.search_docs(
            EXECUTIONS_INDEX,
            {
                "query": {"match_all": {}},
                "sort": [{"start_time": {"order": "desc"}}],
                "size": size,
            },
        )
        return [
            {**hit.get("_source", {}), "id": hit.get("_id")}
            for hit in (response or {}).get("hits", {}).get("hits", [])
        ]

    async def get_execution(self, execution_id: str) -> dict[str, Any]:
        """Return one execution payload by ID."""
        response = await self.data_client.get_doc_properties(
            EXECUTIONS_INDEX, execution_id
        )
        properties = (response or {}).get("properties", {})
        if not properties:
            from httpx import HTTPStatusError, Request, Response

            raise HTTPStatusError(
                f"Execution '{execution_id}' not found.",
                request=Request("GET", f"/executions/{execution_id}"),
                response=Response(404),
            )
        return {**properties, "id": execution_id}

    async def get_latest_execution_for_org(self, org_id: str) -> dict[str, Any] | None:
        """Return the latest execution payload for an organization."""
        response = await self.data_client.search_docs(
            EXECUTIONS_INDEX,
            {
                "query": {"term": {"organization_id.keyword": org_id}},
                "sort": [{"start_time": {"order": "desc"}}],
                "size": 1,
            },
        )
        hits = (response or {}).get("hits", {}).get("hits", [])
        if not hits:
            return None
        return {**hits[0].get("_source", {}), "id": hits[0].get("_id")}

    async def get_latest_execution_for_org_and_pipeline(
        self, org_id: str, pipeline_name: str
    ) -> dict[str, Any] | None:
        """Return the latest execution payload for one organization and pipeline."""
        response = await self.data_client.search_docs(
            EXECUTIONS_INDEX,
            {
                "query": {
                    "bool": {
                        "filter": [
                            {"term": {"organization_id.keyword": org_id}},
                            {"term": {"pipeline_name.keyword": pipeline_name}},
                        ]
                    }
                },
                "sort": [{"start_time": {"order": "desc"}}],
                "size": 1,
            },
        )
        hits = (response or {}).get("hits", {}).get("hits", [])
        if not hits:
            return None
        return {**hits[0].get("_source", {}), "id": hits[0].get("_id")}

    async def list_execution_steps(
        self, execution_id: str, *, size: int
    ) -> list[dict[str, Any]]:
        """Return all step payloads for one execution."""
        response = await self.data_client.search_docs(
            EXECUTION_STEPS_INDEX,
            {
                "query": {"term": {"execution_id.keyword": execution_id}},
                "size": size,
            },
        )
        return [
            {**hit.get("_source", {}), "id": hit.get("_id")}
            for hit in (response or {}).get("hits", {}).get("hits", [])
        ]

    async def list_execution_steps_by_claim(
        self, claim_id: str, *, size: int
    ) -> list[dict[str, Any]]:
        """Return step payloads for one claim."""
        response = await self.data_client.search_docs(
            EXECUTION_STEPS_INDEX,
            {
                "query": {"term": {"claim_id.keyword": claim_id}},
                "sort": [{"timestamp": {"order": "desc"}}],
                "size": size,
            },
        )
        return [
            {**hit.get("_source", {}), "id": hit.get("_id")}
            for hit in (response or {}).get("hits", {}).get("hits", [])
        ]

    async def get_execution_step(self, step_id: str) -> dict[str, Any]:
        """Return one step payload by ID."""
        response = await self.data_client.get_doc_properties(
            EXECUTION_STEPS_INDEX, step_id
        )
        return {**(response or {}).get("properties", {}), "id": step_id}


class RelationalExecutionRepository:
    """Execution repository backed by service-ai-relational-data."""

    def __init__(self, client: RelationalDataServiceClient) -> None:
        """Initialize with a relational data service client."""
        self.client = client

    @staticmethod
    def _payload(item: dict[str, Any]) -> dict[str, Any]:
        data = dict(item.get("data") or item)
        row_id = str(item.get("id") or data.get("id"))
        payload = dict(data.get("payload") or {})
        if not payload:
            payload = {k: v for k, v in data.items() if k != "payload"}
        payload["id"] = row_id
        return payload

    async def list_executions(
        self,
        *,
        page: int,
        page_size: int,
        sort_by: str,
        sort_direction: str,
    ) -> list[dict[str, Any]]:
        """Return all execution payloads sorted newest first."""
        response = await self.client.query_table(
            "execution",
            order_by=[{"field": sort_by, "direction": sort_direction}],
            page=page,
            page_size=page_size,
        )
        return [self._payload(item) for item in response.get("items", [])]

    async def get_execution(self, execution_id: str) -> dict[str, Any]:
        """Return one execution payload by ID."""
        try:
            row = await self.client.get_row("execution", execution_id)
        except HTTPStatusError as err:
            if err.response.status_code == 404:
                raise
            raise
        return self._payload(row)

    async def get_latest_execution_for_org(self, org_id: str) -> dict[str, Any] | None:
        """Return the latest execution payload for an organization."""
        response = await self.client.query_table(
            "execution",
            filters=[{"field": "organization_id", "operator": "eq", "value": org_id}],
            order_by=[{"field": "start_time", "direction": "desc"}],
            page=1,
            page_size=1,
        )
        items = response.get("items", [])
        return self._payload(items[0]) if items else None

    async def get_latest_execution_for_org_and_pipeline(
        self, org_id: str, pipeline_name: str
    ) -> dict[str, Any] | None:
        """Return the latest execution payload for one organization and pipeline."""
        response = await self.client.query_table(
            "execution",
            filters=[
                {"field": "organization_id", "operator": "eq", "value": org_id},
                {"field": "pipeline_name", "operator": "eq", "value": pipeline_name},
            ],
            order_by=[{"field": "start_time", "direction": "desc"}],
            page=1,
            page_size=1,
        )
        items = response.get("items", [])
        return self._payload(items[0]) if items else None

    async def list_execution_steps(
        self,
        execution_id: str,
        *,
        page: int,
        page_size: int,
        sort_by: str,
        sort_direction: str,
    ) -> list[dict[str, Any]]:
        """Return all step payloads for one execution."""
        response = await self.client.query_table(
            "execution_step",
            filters=[
                {"field": "execution_id", "operator": "eq", "value": execution_id}
            ],
            order_by=[{"field": sort_by, "direction": sort_direction}],
            page=page,
            page_size=page_size,
        )
        return [self._payload(item) for item in response.get("items", [])]

    async def list_execution_steps_by_claim(
        self,
        claim_id: str,
        *,
        page: int,
        page_size: int,
        sort_by: str,
        sort_direction: str,
    ) -> list[dict[str, Any]]:
        """Return step payloads for one claim."""
        response = await self.client.query_table(
            "execution_step",
            filters=[{"field": "claim_id", "operator": "eq", "value": claim_id}],
            order_by=[{"field": sort_by, "direction": sort_direction}],
            page=page,
            page_size=page_size,
        )
        return [self._payload(item) for item in response.get("items", [])]

    async def get_execution_step(self, step_id: str) -> dict[str, Any]:
        """Return one step payload by ID."""
        row = await self.client.get_row("execution_step", step_id)
        return self._payload(row)

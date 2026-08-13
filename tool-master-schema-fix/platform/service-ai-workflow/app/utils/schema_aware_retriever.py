"""Workflow-local schema-aware SQL execution helpers."""

from __future__ import annotations

from typing import Any, ClassVar

from library_ai_data_client.data_service_client import DataServiceClient

from app.utils.schema_query_builder import SchemaQueryBuilder, SchemaQueryBuilderError


class SchemaAwareRetrieverNode:
    """Base helper for nodes that execute master schema-driven SQL."""

    schema_path: ClassVar[str | None] = None
    statement_id: ClassVar[str | None] = None

    def __init__(
        self,
        data_client: DataServiceClient | None = None,
        query_builder: SchemaQueryBuilder | None = None,
    ) -> None:
        """Initialize shared clients and query metadata access."""
        self.data_client = data_client or DataServiceClient()
        self.query_builder = query_builder or SchemaQueryBuilder()

    async def execute_schema_query(
        self,
        connection_id: str,
        schema_path: str | None = None,
        timeout_ms: int | None = None,
        **params: Any,
    ) -> dict[str, Any]:
        """Execute a schema-driven query and return raw results."""
        resolved_path = schema_path or self.schema_path
        if not resolved_path:
            raise SchemaQueryBuilderError(
                f"{self.__class__.__name__} is missing schema_path."
            )

        sql = self.query_builder.get_query(resolved_path, **params)
        return await self._execute_sql(
            connection_id=connection_id,
            sql=sql,
            timeout_ms=timeout_ms,
        )

    async def query_from_schema(
        self,
        connection_id: str,
        schema_path: str | None = None,
        timeout_ms: int | None = None,
        **params: Any,
    ) -> list[dict[str, Any]]:
        """Execute a schema-driven query and return rows."""
        result = await self.execute_schema_query(
            connection_id=connection_id,
            schema_path=schema_path,
            timeout_ms=timeout_ms,
            **params,
        )
        return self._extract_rows(result)

    async def execute_named_statement(
        self,
        connection_id: str,
        statement_id: str | None = None,
        timeout_ms: int | None = None,
        **params: Any,
    ) -> dict[str, Any]:
        """Execute a named root-level statement and return raw results."""
        resolved_statement_id = statement_id or self.statement_id
        if not resolved_statement_id:
            raise SchemaQueryBuilderError(
                f"{self.__class__.__name__} is missing statement_id."
            )

        sql = self.query_builder.get_named_statement(resolved_statement_id, **params)
        return await self._execute_sql(
            connection_id=connection_id,
            sql=sql,
            timeout_ms=timeout_ms,
        )

    async def query_from_named_statement(
        self,
        connection_id: str,
        statement_id: str | None = None,
        timeout_ms: int | None = None,
        **params: Any,
    ) -> list[dict[str, Any]]:
        """Execute a named root-level statement and return rows."""
        result = await self.execute_named_statement(
            connection_id=connection_id,
            statement_id=statement_id,
            timeout_ms=timeout_ms,
            **params,
        )
        return self._extract_rows(result)

    async def _execute_sql(
        self,
        connection_id: str,
        sql: str,
        timeout_ms: int | None = None,
    ) -> dict[str, Any]:
        """Run SQL through the data service client."""
        execute_kwargs: dict[str, Any] = {
            "connection_id": connection_id,
            "sql": sql,
        }
        if timeout_ms is not None:
            execute_kwargs["timeout_ms"] = timeout_ms

        return await self.data_client.execute_sql(**execute_kwargs)

    def _extract_rows(self, result: dict[str, Any]) -> list[dict[str, Any]]:
        """Normalize data-service SQL responses."""
        rows = result.get("rows", [])
        return rows if isinstance(rows, list) else []

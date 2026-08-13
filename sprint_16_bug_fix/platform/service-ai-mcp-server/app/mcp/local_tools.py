"""Local tools for the FastMCP server."""

from app.models.query import (
    DatabaseFlexibleWhere,
    DatabaseWhereClause,
    FieldSearchRequest,
)
from app.providers.base import BaseConnectionProvider
from app.providers.utils import get_data_connector
from app.services.connections import ConnectionsServiceClient
from app.services.data import DataServiceClient


def register_local_tools(mcp):
    """Register local tools with the FastMCP server."""
    connection_service = ConnectionsServiceClient()
    data_service = DataServiceClient()

    @mcp.tool(name="multiply")
    def multiply(a: int, b: int) -> int:
        """Multiply two integers."""
        return a * b

    @mcp.tool(name="add")
    def add(a: int, b: int) -> int:
        """Add two integers."""
        return a + b

    @mcp.tool(name="subtract")
    def subtract(a: int, b: int) -> int:
        """Subtract two integers."""
        return a - b

    @mcp.tool(name="divide")
    def divide(a: int, b: int) -> float:
        """Divide two integers."""
        if b == 0:
            raise ValueError("Cannot divide by zero.")
        return a / b

    @mcp.tool(name="string_length")
    def string_length(text: str) -> int:
        """Calculate the length of a given string."""
        return len(text)

    @mcp.tool(name="string_reverser")
    def reverse_string(text: str) -> str:
        """Reverse a given string."""
        return text[::-1]

    @mcp.tool(name="query_database")
    async def query_database(
        connection_id: str,
        from_table: str,
        select_fields: list[str],
        where: DatabaseWhereClause | None = None,
        limit: int = None,
    ) -> list[dict]:
        """Perform a SQL query against a given connection.

        Returns:
            A list of query results.

        """
        connection = await connection_service.get_connection(connection_id)
        connection["config"]["type"] = connection.get("type", "")
        config = connection.get("config", {})

        connector_cls: type[BaseConnectionProvider] = get_data_connector(config["type"])
        async with connector_cls(config) as connector:
            return await connector.query(
                from_table=from_table,
                select_fields=select_fields,
                where=where.model_dump(),
                limit=limit,
            )

    def _normalize_where(where_like):
        """Normalize the WHERE clause input for database queries.

        Accepts:
          • None
          • DatabaseWhereClause
          • list[DatabaseWhereClause]
          • DatabaseFlexibleWhere
          • raw dict / list

        Returns a raw dict/list/None ready for SQLConnectionProvider._build_where_clause
        """
        if where_like is None:
            return None
        # Pydantic models (v2) expose .model_dump
        if hasattr(where_like, "model_dump"):
            dumped = where_like.model_dump(by_alias=True, exclude_none=True)
            # DatabaseFlexibleWhere wraps payload under 'expression'
            if isinstance(dumped, dict) and "expression" in dumped and len(dumped) == 1:
                return dumped["expression"]
            return dumped
        # list of pydantic models?
        if (
            isinstance(where_like, list)
            and where_like
            and hasattr(where_like[0], "model_dump")
        ):
            return [w.model_dump(by_alias=True, exclude_none=True) for w in where_like]
        # already a dict/list
        return where_like

    @mcp.tool(name="insert_database")
    async def insert_database(
        connection_id: str,
        into_table: str,
        values: dict | list[dict],
        returning: list[str] | None = None,
        use_transaction: bool = True,
    ) -> list[dict] | dict:
        """INSERT one or many rows into a table. Optionally RETURNING columns."""
        connection = await connection_service.get_connection(connection_id)
        connection["config"]["type"] = connection.get("type", "")
        config = connection.get("config", {})

        connector_cls: type[BaseConnectionProvider] = get_data_connector(config["type"])
        async with connector_cls(config) as connector:
            return await connector.insert(
                into_table=into_table,
                values=values,
                returning=returning,
                use_transaction=use_transaction,
            )

    @mcp.tool(name="update_database")
    async def update_database(
        connection_id: str,
        table_name: str,
        values: dict,
        where: (
            DatabaseFlexibleWhere
            | DatabaseWhereClause
            | list[DatabaseWhereClause]
            | dict
            | list
            | None
        ) = None,
        returning: list[str] | None = None,
        use_transaction: bool = True,
        allow_all: bool = False,
    ) -> list[dict] | dict:
        """UPDATE rows in a table. Requires a WHERE by default."""
        connection = await connection_service.get_connection(connection_id)
        connection["config"]["type"] = connection.get("type", "")
        config = connection.get("config", {})

        where_payload = _normalize_where(where)

        connector_cls: type[BaseConnectionProvider] = get_data_connector(config["type"])
        async with connector_cls(config) as connector:
            return await connector.update(
                table_name=table_name,
                values=values,
                where=where_payload,
                returning=returning,
                use_transaction=use_transaction,
                allow_all=allow_all,
            )

    @mcp.tool(name="delete_database")
    async def delete_database(
        connection_id: str,
        from_table: str,
        where: (
            DatabaseFlexibleWhere
            | DatabaseWhereClause
            | list[DatabaseWhereClause]
            | dict
            | list
            | None
        ) = None,
        returning: list[str] | None = None,
        use_transaction: bool = True,
        allow_all: bool = False,
    ) -> list[dict] | dict:
        """DELETE rows from a table. Requires a WHERE by default."""
        connection = await connection_service.get_connection(connection_id)
        connection["config"]["type"] = connection.get("type", "")
        config = connection.get("config", {})

        where_payload = _normalize_where(where)

        connector_cls: type[BaseConnectionProvider] = get_data_connector(config["type"])
        async with connector_cls(config) as connector:
            return await connector.delete(
                from_table=from_table,
                where=where_payload,
                returning=returning,
                use_transaction=use_transaction,
                allow_all=allow_all,
            )

    @mcp.tool(name="elastic_local_get_all_indices")
    async def elastic_local_get_all_indices() -> dict:
        """Retrieve all Elasticsearch indices from the data service."""
        return await data_service.get_all_indices()

    @mcp.tool(name="elastic_local_get_all_docs")
    async def elastic_local_get_all_docs(index: str, size: int) -> dict:
        """Retrieve all documents from a specified index."""
        return await data_service.get_all_docs(index=index, size=size)

    @mcp.tool(name="elastic_local_get_doc_properties")
    async def elastic_local_get_doc_properties(index: str, doc_id: str) -> dict:
        """Retrieve metadata or properties of a single document."""
        return await data_service.get_doc_properties(index=index, doc_id=doc_id)

    @mcp.tool(name="elastic_local_create_document")
    async def elastic_local_create_document(index: str, document_body: dict) -> dict:
        """Create a new document in the specified index."""
        return await data_service.create_document(
            index=index, document_body=document_body
        )

    @mcp.tool(name="elastic_local_update_document")
    async def elastic_local_update_document(
        index: str, doc_id: str, document_body: dict
    ) -> dict:
        """Update an existing document in the specified index."""
        return await data_service.update_document(
            index=index, doc_id=doc_id, document_body=document_body
        )

    @mcp.tool(name="elastic_local_search_docs")
    async def elastic_local_search_docs(index: str, query_body: dict) -> dict:
        """Search documents in an index using a raw Elasticsearch query."""
        return await data_service.search_docs(index=index, query_body=query_body)

    @mcp.tool(name="elastic_local_search_field")
    async def elastic_local_search_field(
        index: str, field_request: FieldSearchRequest
    ) -> dict:
        """Search a single field using 'term' | 'terms' | 'match'."""
        # The client expects a dict payload
        return await data_service.search_field(
            index=index,
            field_request=field_request.model_dump(by_alias=True, exclude_none=True),
        )

    @mcp.tool(name="elastic_local_get_index_mapping")
    async def elastic_local_get_index_mapping(index: str) -> dict:
        """Retrieve the mapping for a specific index."""
        return await data_service.get_index_mapping(index=index)

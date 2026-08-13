"""Local tools for the FastMCP server."""

from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_data_client.data_service_client import DataServiceClient

from app.core.config import settings
from app.models.query import (
    DatabaseFlexibleWhere,
    DatabaseWhereClause,
    FieldSearchRequest,
)
from app.providers.base import BaseConnectionProvider
from app.providers.utils import get_data_connector


def register_local_tools(mcp):
    """Register local tools with the FastMCP server."""
    connection_service = ConnectionsServiceClient(
        base_url=settings.CONNECTIONS_SERVICE_URL,
        service_name="service-ai-mcp-server"
    )
    data_service = DataServiceClient(
        base_url=settings.DATA_SERVICE_URL,
        service_name="service-ai-mcp-server"
        )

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

    async def _get_provider_for_connection(
        connection_id: str,
    ) -> BaseConnectionProvider:
        connection = await connection_service.get_connection(connection_id)
        connection["config"]["type"] = connection.get("type", "")
        config = connection.get("config", {})
        provider_cls: type[BaseConnectionProvider] = get_data_connector(config["type"])
        return provider_cls(config)

    @mcp.tool(name="elastic_get_all_indices")
    async def elastic_get_all_indices(connection_id: str | None = None) -> dict:
        """List indices. If no connection_id provided, use legacy data-service."""
        if not connection_id:
            return await data_service.get_all_indices()
        async with await _get_provider_for_connection(connection_id) as provider:
            return await provider.list_indices()

    @mcp.tool(name="elastic_get_all_docs")
    async def elastic_get_all_docs(
        index: str, size: int, connection_id: str | None = None
    ) -> dict:
        """Get documents. If no connection_id provided, use legacy data-service."""
        if not connection_id:
            return await data_service.get_all_docs(index=index, size=size)
        async with await _get_provider_for_connection(connection_id) as provider:
            return await provider.get_docs(index=index, size=size)

    @mcp.tool(name="elastic_get_doc_properties")
    async def elastic_get_doc_properties(
        index: str, doc_id: str, connection_id: str | None = None
    ) -> dict:
        """Get doc by id. If no connection_id provided, use legacy data-service."""
        if not connection_id:
            return await data_service.get_doc_properties(index=index, doc_id=doc_id)
        async with await _get_provider_for_connection(connection_id) as provider:
            return await provider.get_doc_properties(index=index, doc_id=doc_id)

    @mcp.tool(name="elastic_create_document")
    async def elastic_create_document(
        index: str, document_body: dict, connection_id: str | None = None
    ) -> dict:
        """Create doc. If no connection_id provided, use legacy data-service."""
        if not connection_id:
            return await data_service.create_document(
                index=index, document_body=document_body
            )
        async with await _get_provider_for_connection(connection_id) as provider:
            return await provider.create_document(
                index=index, document_body=document_body
            )

    @mcp.tool(name="elastic_update_document")
    async def elastic_update_document(
        index: str, doc_id: str, document_body: dict, connection_id: str | None = None
    ) -> dict:
        """Update doc. If no connection_id provided, use legacy data-service."""
        if not connection_id:
            return await data_service.update_document(
                index=index, doc_id=doc_id, document_body=document_body
            )
        async with await _get_provider_for_connection(connection_id) as provider:
            return await provider.update_document(
                index=index, doc_id=doc_id, document_body=document_body
            )

    @mcp.tool(name="elastic_delete_document")
    async def elastic_delete_document(
        index: str, doc_id: str, connection_id: str | None = None
    ) -> dict:
        """Delete doc. If no connection_id provided, use legacy data-service."""
        if not connection_id:
            return await data_service.delete_document(index=index, doc_id=doc_id)
        async with await _get_provider_for_connection(connection_id) as provider:
            return await provider.delete_document(index=index, doc_id=doc_id)

    @mcp.tool(name="elastic_search_docs")
    async def elastic_search_docs(
        index: str, query_body: dict, connection_id: str | None = None
    ) -> dict:
        """Raw DSL search. If no connection_id provided, use legacy data-service."""
        if not connection_id:
            return await data_service.search_docs(index=index, query_body=query_body)
        async with await _get_provider_for_connection(connection_id) as provider:
            return await provider.search_docs(index=index, query_body=query_body)

    @mcp.tool(name="elastic_search_field")
    async def elastic_search_field(
        index: str, field_request: FieldSearchRequest, connection_id: str | None = None
    ) -> dict:
        """term/terms/match by field. If no connection_id provided, use data-service."""
        if not connection_id:
            return await data_service.search_field(
                index=index,
                field_request=field_request.model_dump(
                    by_alias=True, exclude_none=True
                ),
            )
        async with await _get_provider_for_connection(connection_id) as provider:
            return await provider.search_field(
                index=index,
                field_request=field_request.model_dump(
                    by_alias=True, exclude_none=True
                ),
            )

    @mcp.tool(name="elastic_get_index_mapping")
    async def elastic_get_index_mapping(
        index: str, connection_id: str | None = None
    ) -> dict:
        """Get index mapping. If no connection_id provided, use legacy data-service."""
        if not connection_id:
            return await data_service.get_index_mapping(index=index)
        async with await _get_provider_for_connection(connection_id) as provider:
            return await provider.get_index_mapping(index=index)

    @mcp.tool(name="elastic_bulk_update_documents")
    async def elastic_bulk_update_documents(
        index: str, documents: list[dict], connection_id: str | None = None
    ) -> dict:
        """Bulk upsert. If no connection_id provided, use legacy data-service."""
        if not connection_id:
            return await data_service.bulk_update_documents(
                index=index, documents=documents
            )
        async with await _get_provider_for_connection(connection_id) as provider:
            return await provider.bulk_update_documents(
                index=index, documents=documents
            )

    @mcp.tool(name="elastic_bulk_delete_documents")
    async def elastic_bulk_delete_documents(
        index: str, doc_ids: list[str], connection_id: str | None = None
    ) -> dict:
        """Bulk delete. If no connection_id provided, use legacy data-service."""
        if not connection_id:
            return await data_service.bulk_delete_documents(
                index=index, doc_ids=doc_ids
            )
        async with await _get_provider_for_connection(connection_id) as provider:
            return await provider.bulk_delete_documents(index=index, doc_ids=doc_ids)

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

    # -------------------------
    # MongoDB (connection-aware only)
    # -------------------------

    async def _get_mongo_provider(connection_id: str) -> BaseConnectionProvider:
        connection = await connection_service.get_connection(connection_id)
        connection["config"]["type"] = connection.get("type", "")
        config = connection.get("config", {})
        provider_cls: type[BaseConnectionProvider] = get_data_connector(config["type"])
        return provider_cls(config)

    @mcp.tool(name="mongo_list_collections")
    async def mongo_list_collections(connection_id: str) -> list[str]:
        """List Mongo collections for a given connection."""
        async with await _get_mongo_provider(connection_id) as provider:
            return await provider.list_collections()

    @mcp.tool(name="mongo_find")
    async def mongo_find(
        connection_id: str,
        collection: str,
        filter: dict,
        projection: list[str] | None = None,
        limit: int | None = None,
        sort: list[tuple[str, int]] | None = None,
        skip: int | None = None,
    ) -> list[dict]:
        """Find documents in Mongo."""
        async with await _get_mongo_provider(connection_id) as provider:
            return await provider.find(
                collection,
                filter,
                projection=projection,
                limit=limit,
                sort=sort,
                skip=skip,
            )

    @mcp.tool(name="mongo_aggregate")
    async def mongo_aggregate(
        connection_id: str,
        collection: str,
        pipeline: list[dict],
        allowDiskUse: bool = False,
    ) -> list[dict]:
        """Run an aggregation pipeline."""
        async with await _get_mongo_provider(connection_id) as provider:
            return await provider.aggregate(
                collection, pipeline, allowDiskUse=allowDiskUse
            )

    @mcp.tool(name="mongo_insert_one")
    async def mongo_insert_one(
        connection_id: str, collection: str, document: dict
    ) -> dict:
        """Insert one document."""
        async with await _get_mongo_provider(connection_id) as provider:
            return await provider.insert_one(collection, document)

    @mcp.tool(name="mongo_update_one")
    async def mongo_update_one(
        connection_id: str,
        collection: str,
        filter: dict,
        update: dict,
        upsert: bool = False,
    ) -> dict:
        """Update one document."""
        async with await _get_mongo_provider(connection_id) as provider:
            return await provider.update_one(collection, filter, update, upsert=upsert)

    @mcp.tool(name="mongo_delete_one")
    async def mongo_delete_one(
        connection_id: str, collection: str, filter: dict
    ) -> dict:
        """Delete one document."""
        async with await _get_mongo_provider(connection_id) as provider:
            return await provider.delete_one(collection, filter)

    @mcp.tool(name="mongo_bulk_write")
    async def mongo_bulk_write(
        connection_id: str, collection: str, operations: list[dict]
    ) -> dict:
        """Bulk write (insert/update/delete)."""
        async with await _get_mongo_provider(connection_id) as provider:
            return await provider.bulk_write(collection, operations)
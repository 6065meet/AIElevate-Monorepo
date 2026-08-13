"""Database, Elasticsearch, and MongoDB tools."""

from typing import Any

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

from .base import BaseLocalToolSet


class DatabaseTools(BaseLocalToolSet):
    """Connection-aware tools: SQL, Elasticsearch, MongoDB."""

    def __init__(self, mcp):
        """Initialize with connection and data service clients."""
        super().__init__(mcp)
        self.connection_service = ConnectionsServiceClient(
            base_url=settings.CONNECTIONS_SERVICE_URL,
            service_name="service-ai-mcp-server",
        )
        self.data_service = DataServiceClient(
            base_url=settings.DATA_SERVICE_URL,
            service_name="service-ai-mcp-server",
        )

    # ---------- internal helpers ----------

    async def _get_provider_for_connection(
        self,
        connection_id: str,
    ) -> BaseConnectionProvider:
        connection = await self.connection_service.get_connection(connection_id)
        connection["config"]["type"] = connection.get("type", "")
        config = connection.get("config", {})
        provider_cls: type[BaseConnectionProvider] = get_data_connector(config["type"])
        return provider_cls(config)

    def _normalize_where(self, where_like: Any) -> Any:
        """Normalize WHERE input for database queries into raw dict/list/None."""
        if where_like is None:
            return None

        # Pydantic-style
        if hasattr(where_like, "model_dump"):
            dumped = where_like.model_dump(by_alias=True, exclude_none=True)
            # DatabaseFlexibleWhere wraps payload under 'expression'
            if isinstance(dumped, dict) and set(dumped.keys()) == {"expression"}:
                return dumped["expression"]
            return dumped

        # list of Pydantic-style
        if (
            isinstance(where_like, list)
            and where_like
            and hasattr(where_like[0], "model_dump")
        ):
            return [w.model_dump(by_alias=True, exclude_none=True) for w in where_like]

        # Already dict/list/primitive
        return where_like

    # ---------- registration ----------

    def register(self) -> None:
        """Register database, Elasticsearch, and MongoDB tools."""
        self._register_sql_tools()
        self._register_elastic_tools()
        self._register_mongo_tools()

    # ---------- SQL tools ----------

    def _register_sql_tools(self) -> None:
        mcp = self.mcp

        @mcp.tool(name="query_database")
        async def query_database(
            connection_id: str,
            from_table: str,
            select_fields: list[str],
            where: DatabaseWhereClause | None = None,
            limit: int | None = None,
        ) -> list[dict]:
            """Perform a SQL query against a given connection."""
            connection = await self.connection_service.get_connection(connection_id)
            connection["config"]["type"] = connection.get("type", "")
            config = connection.get("config", {})

            connector_cls: type[BaseConnectionProvider] = get_data_connector(
                config["type"]
            )
            async with connector_cls(config) as connector:
                return await connector.query(
                    from_table=from_table,
                    select_fields=select_fields,
                    where=where.model_dump() if where else None,
                    limit=limit,
                )

        @mcp.tool(name="insert_database")
        async def insert_database(
            connection_id: str,
            into_table: str,
            values: dict | list[dict],
            returning: list[str] | None = None,
            use_transaction: bool = True,
        ) -> list[dict] | dict:
            """INSERT one or many rows into a table. Optionally RETURNING columns."""
            connection = await self.connection_service.get_connection(connection_id)
            connection["config"]["type"] = connection.get("type", "")
            config = connection.get("config", {})

            connector_cls: type[BaseConnectionProvider] = get_data_connector(
                config["type"]
            )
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
            connection = await self.connection_service.get_connection(connection_id)
            connection["config"]["type"] = connection.get("type", "")
            config = connection.get("config", {})

            where_payload = self._normalize_where(where)

            connector_cls: type[BaseConnectionProvider] = get_data_connector(
                config["type"]
            )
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
            connection = await self.connection_service.get_connection(connection_id)
            connection["config"]["type"] = connection.get("type", "")
            config = connection.get("config", {})

            where_payload = self._normalize_where(where)

            connector_cls: type[BaseConnectionProvider] = get_data_connector(
                config["type"]
            )
            async with connector_cls(config) as connector:
                return await connector.delete(
                    from_table=from_table,
                    where=where_payload,
                    returning=returning,
                    use_transaction=use_transaction,
                    allow_all=allow_all,
                )

    # ---------- Elasticsearch tools ----------

    def _register_elastic_tools(self) -> None:
        mcp = self.mcp

        @mcp.tool(name="elastic_get_all_indices")
        async def elastic_get_all_indices(
            connection_id: str | None = None,
        ) -> dict:
            """List indices. If no connection_id provided, use legacy data-service."""
            if not connection_id:
                return await self.data_service.get_all_indices()
            async with await self._get_provider_for_connection(
                connection_id
            ) as provider:
                return await provider.list_indices()

        @mcp.tool(name="elastic_get_all_docs")
        async def elastic_get_all_docs(
            index: str,
            size: int,
            connection_id: str | None = None,
        ) -> dict:
            """Get documents. If no connection_id provided, use legacy data-service."""
            if not connection_id:
                return await self.data_service.get_all_docs(index=index, size=size)
            async with await self._get_provider_for_connection(
                connection_id
            ) as provider:
                return await provider.get_docs(index=index, size=size)

        @mcp.tool(name="elastic_get_doc_properties")
        async def elastic_get_doc_properties(
            index: str,
            doc_id: str,
            connection_id: str | None = None,
        ) -> dict:
            """Get doc by id. If no connection_id provided, use legacy data-service."""
            if not connection_id:
                return await self.data_service.get_doc_properties(
                    index=index, doc_id=doc_id
                )
            async with await self._get_provider_for_connection(
                connection_id
            ) as provider:
                return await provider.get_doc_properties(index=index, doc_id=doc_id)

        @mcp.tool(name="elastic_create_document")
        async def elastic_create_document(
            index: str,
            document_body: dict,
            connection_id: str | None = None,
        ) -> dict:
            """Create doc. If no connection_id provided, use legacy data-service."""
            if not connection_id:
                return await self.data_service.create_document(
                    index=index, document_body=document_body
                )
            async with await self._get_provider_for_connection(
                connection_id
            ) as provider:
                return await provider.create_document(
                    index=index, document_body=document_body
                )

        @mcp.tool(name="elastic_update_document")
        async def elastic_update_document(
            index: str,
            doc_id: str,
            document_body: dict,
            connection_id: str | None = None,
        ) -> dict:
            """Update doc. If no connection_id provided, use legacy data-service."""
            if not connection_id:
                return await self.data_service.update_document(
                    index=index, doc_id=doc_id, document_body=document_body
                )
            async with await self._get_provider_for_connection(
                connection_id
            ) as provider:
                return await provider.update_document(
                    index=index, doc_id=doc_id, document_body=document_body
                )

        @mcp.tool(name="elastic_delete_document")
        async def elastic_delete_document(
            index: str,
            doc_id: str,
            connection_id: str | None = None,
        ) -> dict:
            """Delete doc. If no connection_id provided, use legacy data-service."""
            if not connection_id:
                return await self.data_service.delete_document(
                    index=index, doc_id=doc_id
                )
            async with await self._get_provider_for_connection(
                connection_id
            ) as provider:
                return await provider.delete_document(index=index, doc_id=doc_id)

        @mcp.tool(name="elastic_search_docs")
        async def elastic_search_docs(
            index: str,
            query_body: dict,
            connection_id: str | None = None,
        ) -> dict:
            """Raw DSL search. If no connection_id provided, use legacy data-service."""
            if not connection_id:
                return await self.data_service.search_docs(
                    index=index, query_body=query_body
                )
            async with await self._get_provider_for_connection(
                connection_id
            ) as provider:
                return await provider.search_docs(index=index, query_body=query_body)

        @mcp.tool(name="elastic_search_field")
        async def elastic_search_field(
            index: str,
            field_request: FieldSearchRequest,
            connection_id: str | None = None,
        ) -> dict:
            """term/terms/match by field.

            If no connection_id provided, use data-service.
            """
            payload = field_request.model_dump(by_alias=True, exclude_none=True)
            if not connection_id:
                return await self.data_service.search_field(
                    index=index,
                    field_request=payload,
                )
            async with await self._get_provider_for_connection(
                connection_id
            ) as provider:
                return await provider.search_field(
                    index=index,
                    field_request=payload,
                )

        @mcp.tool(name="elastic_get_index_mapping")
        async def elastic_get_index_mapping(
            index: str,
            connection_id: str | None = None,
        ) -> dict:
            """Get index mapping. If no connection_id provided, use data-service."""
            if not connection_id:
                return await self.data_service.get_index_mapping(index=index)
            async with await self._get_provider_for_connection(
                connection_id
            ) as provider:
                return await provider.get_index_mapping(index=index)

        @mcp.tool(name="elastic_bulk_update_documents")
        async def elastic_bulk_update_documents(
            index: str,
            documents: list[dict],
            connection_id: str | None = None,
        ) -> dict:
            """Bulk upsert. If no connection_id provided, use legacy data-service."""
            if not connection_id:
                return await self.data_service.bulk_update_documents(
                    index=index, documents=documents
                )
            async with await self._get_provider_for_connection(
                connection_id
            ) as provider:
                return await provider.bulk_update_documents(
                    index=index, documents=documents
                )

        @mcp.tool(name="elastic_bulk_delete_documents")
        async def elastic_bulk_delete_documents(
            index: str,
            doc_ids: list[str],
            connection_id: str | None = None,
        ) -> dict:
            """Bulk delete. If no connection_id provided, use legacy data-service."""
            if not connection_id:
                return await self.data_service.bulk_delete_documents(
                    index=index, doc_ids=doc_ids
                )
            async with await self._get_provider_for_connection(
                connection_id
            ) as provider:
                return await provider.bulk_delete_documents(
                    index=index, doc_ids=doc_ids
                )

    # ---------- MongoDB tools ----------

    def _register_mongo_tools(self) -> None:
        mcp = self.mcp

        async def _get_mongo_provider(connection_id: str) -> BaseConnectionProvider:
            # Reuse same connection resolution
            return await self._get_provider_for_connection(connection_id)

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
                    collection,
                    pipeline,
                    allowDiskUse=allowDiskUse,
                )

        @mcp.tool(name="mongo_insert_one")
        async def mongo_insert_one(
            connection_id: str,
            collection: str,
            document: dict,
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
                return await provider.update_one(
                    collection,
                    filter,
                    update,
                    upsert=upsert,
                )

        @mcp.tool(name="mongo_delete_one")
        async def mongo_delete_one(
            connection_id: str,
            collection: str,
            filter: dict,
        ) -> dict:
            """Delete one document."""
            async with await _get_mongo_provider(connection_id) as provider:
                return await provider.delete_one(collection, filter)

        @mcp.tool(name="mongo_bulk_write")
        async def mongo_bulk_write(
            connection_id: str,
            collection: str,
            operations: list[dict],
        ) -> dict:
            """Bulk write (insert/update/delete)."""
            async with await _get_mongo_provider(connection_id) as provider:
                return await provider.bulk_write(collection, operations)

"""Tests for database local tools."""

from unittest.mock import AsyncMock, patch

import pytest
from conftest import _DummyProvider  # reuse helper

from app.models.query import (
    DatabaseFlexibleWhere,
    DatabaseWhereClause,
    FieldSearchRequest,
)

# -------- SQL: query tool --------


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch("app.providers.sql.SQLConnectionProvider.__aenter__", new_callable=AsyncMock)
@patch("app.providers.sql.SQLConnectionProvider.__aexit__", new_callable=AsyncMock)
async def test_query_database(
    mock_exit, mock_enter, mock_get_connection, registered_tools
):
    """Test the query_database tool."""
    tools = await registered_tools()

    mock_get_connection.return_value = {
        "type": "postgres",
        "config": {
            "type": "postgres",
            "host": "localhost",
            "port": 5432,
            "user": "test",
            "password": "test",
            "database": "test_db",
        },
    }

    provider = AsyncMock()
    provider.query.return_value = [{"id": 1, "name": "Test"}]
    mock_enter.return_value = provider

    where_clause = DatabaseWhereClause(field="id", condition="equals", value=1)

    result = await tools["query_database"].fn(
        connection_id="conn-123",
        from_table="users",
        select_fields=["id", "name"],
        where=where_clause,
        limit=1,
    )

    assert result == [{"id": 1, "name": "Test"}]
    provider.query.assert_awaited_once_with(
        from_table="users",
        select_fields=["id", "name"],
        where=where_clause.model_dump(),
        limit=1,
    )


# -------- Elasticsearch: fallback tools --------


@pytest.mark.asyncio
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.get_all_indices",
    new_callable=AsyncMock,
)
async def test_elastic_get_all_indices_fallback(mock_get_all_indices, registered_tools):
    """Test elastic_get_all_indices fallback tool."""
    tools = await registered_tools()
    mock_get_all_indices.return_value = {"indices": ["a", "b"]}

    result = await tools["elastic_get_all_indices"].fn()
    assert result == {"indices": ["a", "b"]}
    mock_get_all_indices.assert_awaited_once_with()


@pytest.mark.asyncio
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.get_all_docs",
    new_callable=AsyncMock,
)
async def test_elastic_get_all_docs_fallback(mock_get_all_docs, registered_tools):
    """Test elastic_get_all_docs fallback tool."""
    tools = await registered_tools()
    mock_get_all_docs.return_value = {"docs": [{"id": "1"}]}

    result = await tools["elastic_get_all_docs"].fn(index="users", size=5)
    assert result == {"docs": [{"id": "1"}]}
    mock_get_all_docs.assert_awaited_once_with(index="users", size=5)


@pytest.mark.asyncio
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.get_doc_properties",
    new_callable=AsyncMock,
)
async def test_elastic_get_doc_properties_fallback(
    mock_get_doc_props, registered_tools
):
    """Test elastic_get_doc_properties fallback tool."""
    tools = await registered_tools()
    mock_get_doc_props.return_value = {"properties": {"foo": "bar"}}

    result = await tools["elastic_get_doc_properties"].fn(index="users", doc_id="123")
    assert result == {"properties": {"foo": "bar"}}
    mock_get_doc_props.assert_awaited_once_with(index="users", doc_id="123")


@pytest.mark.asyncio
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.create_document",
    new_callable=AsyncMock,
)
async def test_elastic_create_document_fallback(mock_create_doc, registered_tools):
    """Test elastic_create_document fallback tool."""
    tools = await registered_tools()
    payload = {"name": "Alice"}
    mock_create_doc.return_value = {"doc_id": "abc123"}

    result = await tools["elastic_create_document"].fn(
        index="users", document_body=payload
    )
    assert result == {"doc_id": "abc123"}
    mock_create_doc.assert_awaited_once_with(index="users", document_body=payload)


@pytest.mark.asyncio
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.update_document",
    new_callable=AsyncMock,
)
async def test_elastic_update_document_fallback(mock_update_doc, registered_tools):
    """Test elastic_update_document fallback tool."""
    tools = await registered_tools()
    payload = {"name": "Bob"}
    mock_update_doc.return_value = {"message": "Document updated successfully"}

    result = await tools["elastic_update_document"].fn(
        index="users", doc_id="xyz", document_body=payload
    )
    assert result == {"message": "Document updated successfully"}
    mock_update_doc.assert_awaited_once_with(
        index="users", doc_id="xyz", document_body=payload
    )


@pytest.mark.asyncio
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.delete_document",
    new_callable=AsyncMock,
)
async def test_elastic_delete_document_fallback(mock_delete_doc, registered_tools):
    """Test elastic_delete_document fallback tool."""
    tools = await registered_tools()
    mock_delete_doc.return_value = {"result": "deleted"}

    result = await tools["elastic_delete_document"].fn(index="users", doc_id="xyz")
    assert result == {"result": "deleted"}
    mock_delete_doc.assert_awaited_once_with(index="users", doc_id="xyz")


@pytest.mark.asyncio
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_docs",
    new_callable=AsyncMock,
)
async def test_elastic_search_docs_fallback(mock_search_docs, registered_tools):
    """Test elastic_search_docs fallback tool."""
    tools = await registered_tools()
    query = {"query": {"match_all": {}}}
    mock_search_docs.return_value = {"hits": {"total": 1, "hits": [{"_id": "1"}]}}

    result = await tools["elastic_search_docs"].fn(index="users", query_body=query)
    assert result == {"hits": {"total": 1, "hits": [{"_id": "1"}]}}
    mock_search_docs.assert_awaited_once_with(index="users", query_body=query)


@pytest.mark.asyncio
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.search_field",
    new_callable=AsyncMock,
)
async def test_elastic_search_field_fallback_builds_payload(
    mock_search_field, registered_tools
):
    """Test elastic_search_field fallback tool builds correct payload."""
    tools = await registered_tools()
    req = FieldSearchRequest(
        path="name.keyword",
        operator="term",
        value="Alice",
        fuzziness=None,
        case_insensitive=True,
        size=10,
        from_=5,
    )
    expected_payload = req.model_dump(by_alias=True, exclude_none=True)

    mock_search_field.return_value = {"hits": {"total": 0, "hits": []}}
    result = await tools["elastic_search_field"].fn(index="users", field_request=req)
    assert result == {"hits": {"total": 0, "hits": []}}
    mock_search_field.assert_awaited_once_with(
        index="users", field_request=expected_payload
    )


@pytest.mark.asyncio
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.get_index_mapping",
    new_callable=AsyncMock,
)
async def test_elastic_get_index_mapping_fallback(mock_get_mapping, registered_tools):
    """Test elastic_get_index_mapping fallback tool."""
    tools = await registered_tools()
    mock_get_mapping.return_value = {
        "indices": ["users"],
        "mapping": {"properties": {"name": {"type": "keyword"}}},
    }

    result = await tools["elastic_get_index_mapping"].fn(index="users")
    assert result == {
        "indices": ["users"],
        "mapping": {"properties": {"name": {"type": "keyword"}}},
    }
    mock_get_mapping.assert_awaited_once_with(index="users")


@pytest.mark.asyncio
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.bulk_update_documents",
    new_callable=AsyncMock,
)
async def test_elastic_bulk_update_documents_fallback(
    mock_bulk_update, registered_tools
):
    """Test elastic_bulk_update_documents fallback tool."""
    tools = await registered_tools()
    docs = [{"_id": "1", "name": "Alice"}]
    mock_bulk_update.return_value = {"errors": False}

    result = await tools["elastic_bulk_update_documents"].fn(
        index="users", documents=docs
    )
    assert result == {"errors": False}
    mock_bulk_update.assert_awaited_once_with(index="users", documents=docs)


@pytest.mark.asyncio
@patch(
    "library_ai_data_client.data_service_client.DataServiceClient.bulk_delete_documents",
    new_callable=AsyncMock,
)
async def test_elastic_bulk_delete_documents_fallback(
    mock_bulk_delete, registered_tools
):
    """Test elastic_bulk_delete_documents fallback tool."""
    tools = await registered_tools()
    ids = ["1", "2"]
    mock_bulk_delete.return_value = {"errors": False}

    result = await tools["elastic_bulk_delete_documents"].fn(index="users", doc_ids=ids)
    assert result == {"errors": False}
    mock_bulk_delete.assert_awaited_once_with(index="users", doc_ids=ids)


# -------- Elasticsearch: connection-aware tools --------


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aenter__",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aexit__",
    new_callable=AsyncMock,
)
async def test_elastic_get_all_indices_connection_aware(
    mock_exit, mock_enter, mock_get_connection, registered_tools
):
    """Test elastic_get_all_indices connection-aware tool."""
    tools = await registered_tools()
    mock_get_connection.return_value = {
        "type": "elasticsearch",
        "config": {
            "type": "elasticsearch",
            "hosts": ["https://es.example.com:9243"],
            "verify_certs": True,
        },
    }
    provider = AsyncMock()
    provider.list_indices.return_value = {"indices": {"users": {}, "logs": {}}}
    mock_enter.return_value = provider

    result = await tools["elastic_get_all_indices"].fn(connection_id="es-1")
    assert result == {"indices": {"users": {}, "logs": {}}}
    provider.list_indices.assert_awaited_once()


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aenter__",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aexit__",
    new_callable=AsyncMock,
)
async def test_elastic_search_docs_connection_aware(
    mock_exit, mock_enter, mock_get_connection, registered_tools
):
    """Test elastic_search_docs connection-aware tool."""
    tools = await registered_tools()
    mock_get_connection.return_value = {
        "type": "elasticsearch",
        "config": {"type": "elasticsearch", "hosts": ["https://es.example.com:9243"]},
    }
    provider = AsyncMock()
    provider.search_docs.return_value = {"hits": {"total": 5}}
    mock_enter.return_value = provider

    query = {"query": {"match": {"name": "Alice"}}}
    result = await tools["elastic_search_docs"].fn(
        index="users", query_body=query, connection_id="es-1"
    )
    assert result == {"hits": {"total": 5}}
    provider.search_docs.assert_awaited_once_with(index="users", query_body=query)


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aenter__",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.elasticsearch.ElasticsearchConnectionProvider.__aexit__",
    new_callable=AsyncMock,
)
async def test_elastic_get_index_mapping_connection_aware(
    mock_exit, mock_enter, mock_get_connection, registered_tools
):
    """Test elastic_get_index_mapping connection-aware tool."""
    tools = await registered_tools()
    mock_get_connection.return_value = {
        "type": "elasticsearch",
        "config": {"type": "elasticsearch", "hosts": ["http://localhost:9200"]},
    }
    provider = AsyncMock()
    provider.get_index_mapping.return_value = {"users": {"mappings": {}}}
    mock_enter.return_value = provider

    result = await tools["elastic_get_index_mapping"].fn(
        index="users", connection_id="es-2"
    )
    assert result == {"users": {"mappings": {}}}
    provider.get_index_mapping.assert_awaited_once_with(index="users")


# -------- MongoDB tools --------


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.mongodb.MongoDBConnectionProvider.__aenter__", new_callable=AsyncMock
)
@patch(
    "app.providers.mongodb.MongoDBConnectionProvider.__aexit__", new_callable=AsyncMock
)
async def test_mongo_list_collections(
    mock_exit, mock_enter, mock_get_connection, registered_tools
):
    """Test the mongo_list_collections tool."""
    tools = await registered_tools()
    mock_get_connection.return_value = {
        "type": "mongodb",
        "config": {
            "type": "mongodb",
            "uri": "mongodb://user:pass@localhost:27017/testdb",
            "database": "testdb",
        },
    }
    provider = AsyncMock()
    provider.list_collections.return_value = ["users", "orders"]
    mock_enter.return_value = provider

    result = await tools["mongo_list_collections"].fn(connection_id="mongo-1")
    assert result == ["users", "orders"]
    provider.list_collections.assert_awaited_once()


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.mongodb.MongoDBConnectionProvider.__aenter__", new_callable=AsyncMock
)
@patch(
    "app.providers.mongodb.MongoDBConnectionProvider.__aexit__", new_callable=AsyncMock
)
async def test_mongo_find(mock_exit, mock_enter, mock_get_connection, registered_tools):
    """Test the mongo_find tool."""
    tools = await registered_tools()
    mock_get_connection.return_value = {
        "type": "mongodb",
        "config": {
            "type": "mongodb",
            "uri": "mongodb://user:pass@localhost:27017/testdb",
            "database": "testdb",
        },
    }
    provider = AsyncMock()
    provider.find.return_value = [{"_id": "1", "name": "Alice"}]
    mock_enter.return_value = provider

    result = await tools["mongo_find"].fn(
        connection_id="mongo-1",
        collection="users",
        filter={"name": "Alice"},
        projection=["_id", "name"],
        limit=1,
    )
    assert result == [{"_id": "1", "name": "Alice"}]
    provider.find.assert_awaited_once_with(
        "users",
        {"name": "Alice"},
        projection=["_id", "name"],
        limit=1,
        sort=None,
        skip=None,
    )


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.mongodb.MongoDBConnectionProvider.__aenter__", new_callable=AsyncMock
)
@patch(
    "app.providers.mongodb.MongoDBConnectionProvider.__aexit__", new_callable=AsyncMock
)
async def test_mongo_aggregate(
    mock_exit, mock_enter, mock_get_connection, registered_tools
):
    """Test the mongo_aggregate tool."""
    tools = await registered_tools()
    mock_get_connection.return_value = {
        "type": "mongodb",
        "config": {
            "type": "mongodb",
            "uri": "mongodb://localhost/testdb",
            "database": "testdb",
        },
    }
    provider = AsyncMock()
    provider.aggregate.return_value = [{"_id": None, "count": 10}]
    mock_enter.return_value = provider

    pipeline = [{"$match": {"active": True}}, {"$count": "count"}]
    result = await tools["mongo_aggregate"].fn(
        connection_id="mongo-2",
        collection="users",
        pipeline=pipeline,
        allowDiskUse=True,
    )
    assert result == [{"_id": None, "count": 10}]
    provider.aggregate.assert_awaited_once_with("users", pipeline, allowDiskUse=True)


@pytest.mark.asyncio
@patch(
    "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch(
    "app.providers.mongodb.MongoDBConnectionProvider.__aenter__", new_callable=AsyncMock
)
@patch(
    "app.providers.mongodb.MongoDBConnectionProvider.__aexit__", new_callable=AsyncMock
)
async def test_mongo_crud_and_bulk(
    mock_exit, mock_enter, mock_get_connection, registered_tools
):
    """Test mongo CRUD and bulk tools."""
    tools = await registered_tools()
    mock_get_connection.return_value = {
        "type": "mongodb",
        "config": {
            "type": "mongodb",
            "uri": "mongodb://localhost/testdb",
            "database": "testdb",
        },
    }
    provider = AsyncMock()
    provider.insert_one.return_value = {"inserted_id": "abc"}
    provider.update_one.return_value = {
        "matched": 1,
        "modified": 1,
        "upserted_id": None,
    }
    provider.delete_one.return_value = {"deleted": 1}
    provider.bulk_write.return_value = {
        "nInserted": 1,
        "nUpserted": 0,
        "nMatched": 1,
        "nModified": 1,
        "nRemoved": 1,
    }
    mock_enter.return_value = provider

    ins = await tools["mongo_insert_one"].fn(
        connection_id="mongo-3", collection="users", document={"name": "Alice"}
    )
    assert ins == {"inserted_id": "abc"}

    upd = await tools["mongo_update_one"].fn(
        connection_id="mongo-3",
        collection="users",
        filter={"name": "Alice"},
        update={"$set": {"active": True}},
        upsert=False,
    )
    assert upd == {"matched": 1, "modified": 1, "upserted_id": None}

    dele = await tools["mongo_delete_one"].fn(
        connection_id="mongo-3", collection="users", filter={"name": "Alice"}
    )
    assert dele == {"deleted": 1}

    bulk_ops = [
        {"insert_one": {"document": {"name": "B"}}},
        {
            "update_one": {
                "filter": {"name": "B"},
                "update": {"$set": {"x": 1}},
                "upsert": True,
            }
        },
        {"delete_one": {"filter": {"name": "C"}}},
    ]
    bulk = await tools["mongo_bulk_write"].fn(
        connection_id="mongo-3", collection="users", operations=bulk_ops
    )
    assert bulk == {
        "nInserted": 1,
        "nUpserted": 0,
        "nMatched": 1,
        "nModified": 1,
        "nRemoved": 1,
    }

    provider.insert_one.assert_awaited_once_with("users", {"name": "Alice"})
    provider.update_one.assert_awaited_once_with(
        "users", {"name": "Alice"}, {"$set": {"active": True}}, upsert=False
    )
    provider.delete_one.assert_awaited_once_with("users", {"name": "Alice"})
    provider.bulk_write.assert_awaited_once_with("users", bulk_ops)


# -------- Normalization helpers using DummyProvider via _patch_connector_and_connection -------- # noqa


@pytest.mark.asyncio
async def test_insert_database_calls_provider_and_returns(
    registered_tools, _patch_connector_and_connection
):
    """Test insert_database normalizes inputs and calls provider."""
    tools = await registered_tools()
    out = await tools["insert_database"].fn(
        connection_id="c1",
        into_table="things",
        values=[{"name": "A"}, {"name": "B"}],
        returning=None,
        use_transaction=True,
    )

    assert out["rowcount"] == 2
    op, args = _DummyProvider.calls[-1]
    assert op == "insert"
    assert args["into_table"] == "things"
    assert args["values"] == [{"name": "A"}, {"name": "B"}]
    assert args["use_transaction"] is True
    assert args["returning"] is None


@pytest.mark.asyncio
async def test_update_database_normalizes_single_where(
    registered_tools, _patch_connector_and_connection
):
    """Test update_database normalizes single where clause."""
    tools = await registered_tools()
    where = DatabaseWhereClause(field="id", condition="equals", value=42)
    expected_where = where.model_dump(by_alias=True, exclude_none=True)

    out = await tools["update_database"].fn(
        connection_id="c1",
        table_name="users",
        values={"name": "Zed"},
        where=where,
        returning=None,
        use_transaction=True,
        allow_all=False,
    )

    assert out == {"rowcount": 1}
    op, args = _DummyProvider.calls[-1]
    assert op == "update"
    assert args["table_name"] == "users"
    assert args["values"] == {"name": "Zed"}
    assert args["where"] == expected_where
    assert args["use_transaction"] is True
    assert args["allow_all"] is False


@pytest.mark.asyncio
async def test_update_database_normalizes_list_where(
    registered_tools, _patch_connector_and_connection
):
    """Test update_database normalizes list of where clauses."""
    tools = await registered_tools()
    w1 = DatabaseWhereClause(field="status", condition="equals", value="active")
    w2 = DatabaseWhereClause(field="role", condition="in", value=["admin", "staff"])
    expected = [
        w1.model_dump(by_alias=True, exclude_none=True),
        w2.model_dump(by_alias=True, exclude_none=True),
    ]

    out = await tools["update_database"].fn(
        connection_id="c1",
        table_name="users",
        values={"enabled": True},
        where=[w1, w2],
        returning=None,
        use_transaction=True,
        allow_all=False,
    )

    assert out == {"rowcount": 1}
    op, args = _DummyProvider.calls[-1]
    assert op == "update"
    assert args["where"] == expected


@pytest.mark.asyncio
async def test_update_database_normalizes_flexible_where(
    registered_tools, _patch_connector_and_connection
):
    """Test update_database normalizes flexible where clause."""
    tools = await registered_tools()
    expression = {
        "and": [
            {"field": "age", "condition": "gte", "value": 21},
            {"field": "country", "condition": "equals", "value": "US"},
        ]
    }
    flex = DatabaseFlexibleWhere(expression=expression)

    out = await tools["update_database"].fn(
        connection_id="c1",
        table_name="users",
        values={"vip": True},
        where=flex,
        returning=None,
        use_transaction=True,
        allow_all=False,
    )

    assert out == {"rowcount": 1}
    op, args = _DummyProvider.calls[-1]
    assert op == "update"
    assert args["where"] == expression


@pytest.mark.asyncio
async def test_update_database_accepts_raw_dict_or_list_where(
    registered_tools, _patch_connector_and_connection
):
    """Test update_database accepts raw dict or list for where clause."""
    tools = await registered_tools()

    raw_dict = {"field": "name", "condition": "ilike", "value": "%al%"}
    out1 = await tools["update_database"].fn(
        connection_id="c1",
        table_name="users",
        values={"note": "touched"},
        where=raw_dict,
    )
    assert out1 == {"rowcount": 1}
    assert _DummyProvider.calls[-1][1]["where"] == raw_dict

    raw_list = [
        {"field": "score", "condition": "gt", "value": 50},
        {"field": "tier", "condition": "equals", "value": "gold"},
    ]
    out2 = await tools["update_database"].fn(
        connection_id="c1",
        table_name="users",
        values={"flag": True},
        where=raw_list,
    )
    assert out2 == {"rowcount": 1}
    assert _DummyProvider.calls[-1][1]["where"] == raw_list


@pytest.mark.asyncio
async def test_update_database_raises_without_where_when_disallowed(
    registered_tools, _patch_connector_and_connection
):
    """Test update_database raises error when no where and allow_all is False."""
    tools = await registered_tools()
    with pytest.raises(ValueError, match="Refusing to UPDATE without WHERE"):
        await tools["update_database"].fn(
            connection_id="c1",
            table_name="users",
            values={"x": 1},
            where=None,
            allow_all=False,
        )


@pytest.mark.asyncio
async def test_delete_database_allow_all_true_bypasses_where(
    registered_tools, _patch_connector_and_connection
):
    """Test delete_database with allow_all=True bypasses where clause."""
    tools = await registered_tools()
    out = await tools["delete_database"].fn(
        connection_id="c1",
        from_table="users",
        where=None,
        allow_all=True,
        use_transaction=True,
    )
    assert out == {"rowcount": 1}
    op, args = _DummyProvider.calls[-1]
    assert op == "delete"
    assert args["from_table"] == "users"
    assert args["where"] is None
    assert args["allow_all"] is True


@pytest.mark.asyncio
async def test_update_database_none_where_passes_none(
    registered_tools, _patch_connector_and_connection
):
    """Test update_database with where=None passes None to provider."""
    tools = await registered_tools()
    out = await tools["update_database"].fn(
        connection_id="c1",
        table_name="users",
        values={"x": 2},
        where=None,
        allow_all=True,
    )
    assert out == {"rowcount": 1}
    assert _DummyProvider.calls[-1][1]["where"] is None

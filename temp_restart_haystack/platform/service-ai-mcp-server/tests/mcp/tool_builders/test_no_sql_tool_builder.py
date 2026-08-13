"""Tests for the NoSQLToolBuilder class."""

from unittest.mock import AsyncMock, Mock

import pytest

from app.mcp.tool_builders.no_sql import NoSQLToolBuilder


class _DummyParamModel:
    """Just a marker object to assert identity in tests."""

    pass


@pytest.fixture
def logger():
    """Fixture for a mock logger."""
    lg = Mock()
    lg.info = Mock()
    return lg


@pytest.fixture
def param_model_builder():
    """Fixture for a dummy param model builder."""

    class DummyPMB:
        def build_params_model(self, name, params):
            """Build and returns a dummy param model."""
            # Return a sentinel we can assert against
            return _DummyParamModel()

    return DummyPMB()


def _mk_provider_ctx(provider_mock: AsyncMock):
    """Create a provider class acting as an async context manager."""

    class ProviderCtx:
        def __init__(self, cfg):
            """Initialize the provider context."""
            self.cfg = cfg

        async def __aenter__(self):
            """Enter the async context and return the provider mock."""
            return provider_mock

        async def __aexit__(self, exc_type, exc, tb):
            """Exit the async context."""
            return None

    return ProviderCtx


def test_missing_operation_raises(param_model_builder, logger):
    """Tests that missing operation in tool definition raises ValueError."""
    builder = NoSQLToolBuilder(
        db_helper_dispatch=lambda t: None,
        param_model_builder=param_model_builder,
        logger=logger,
    )
    tool_def = {"name": "no_op_tool", "description": "x"}  # no 'operation'
    with pytest.raises(ValueError, match="missing 'operation'"):
        builder.build_fn_and_model(
            tool_def, connection_config={"type": "mongodb"}, tool_params={}
        )


@pytest.mark.asyncio
async def test_build_returns_param_model_and_invokes_dispatch(
    param_model_builder, logger
):
    """Tests param model return and dispatch invocation."""
    # Arrange a provider with a supported op (Mongo: find)
    provider_mock = AsyncMock()
    provider_mock.find.return_value = [{"_id": "1"}]

    ProviderClass = _mk_provider_ctx(provider_mock)

    # db helper dispatch should be called with cfg['type'] and return ProviderClass
    dispatch_calls = []

    def db_helper_dispatch(t):
        dispatch_calls.append(t)
        assert t == "mongodb"
        return ProviderClass

    builder = NoSQLToolBuilder(
        db_helper_dispatch=db_helper_dispatch,
        param_model_builder=param_model_builder,
        logger=logger,
    )

    tool_def = {
        "name": "mongo_find_tool",
        "description": "find docs",
        "operation": "find",
    }
    connection_config = {
        "type": "mongodb",
        "uri": "mongodb://localhost/db",
        "database": "db",
    }
    tool_params = {
        "collection": {"type": "string"},
        "filter": {"type": "object"},
        "projection": {"type": "array", "items": {"type": "string"}, "nullable": True},
        "limit": {"type": "integer", "nullable": True},
    }

    # Act
    tool_fn, param_model = builder.build_fn_and_model(
        tool_def, connection_config, tool_params
    )
    assert isinstance(param_model, _DummyParamModel)  # came from our dummy PMB

    # Invoke the tool
    res = await tool_fn(
        collection="users",
        filter={"name": "Alice"},
        projection=["_id", "name"],
        limit=1,
    )

    # Assert
    assert res == [{"_id": "1"}]
    provider_mock.find.assert_awaited_once_with(
        collection="users",
        filter={"name": "Alice"},
        projection=["_id", "name"],
        limit=1,
    )
    # Logger called
    logger.info.assert_called()
    # Dispatch was asked for mongodb
    assert dispatch_calls == ["mongodb"]


@pytest.mark.asyncio
async def test_es_search_docs_dispatch(param_model_builder, logger):
    """Tests Elasticsearch search_docs operation dispatch."""
    provider_mock = AsyncMock()
    provider_mock.search_docs.return_value = {"hits": {"total": 2}}

    ProviderClass = _mk_provider_ctx(provider_mock)

    builder = NoSQLToolBuilder(
        db_helper_dispatch=lambda _t: ProviderClass,
        param_model_builder=param_model_builder,
        logger=logger,
    )

    tool_def = {"name": "es_search", "description": "es", "operation": "search_docs"}
    connection_config = {"type": "elasticsearch", "hosts": ["http://localhost:9200"]}
    tool_params = {"index": {"type": "string"}, "query_body": {"type": "object"}}

    tool_fn, _ = builder.build_fn_and_model(tool_def, connection_config, tool_params)
    res = await tool_fn(index="idx", query_body={"query": {"match_all": {}}})

    assert res == {"hits": {"total": 2}}
    provider_mock.search_docs.assert_awaited_once_with(
        index="idx", query_body={"query": {"match_all": {}}}
    )


@pytest.mark.asyncio
async def test_es_list_indices_dispatch(param_model_builder, logger):
    """Tests Elasticsearch list_indices operation dispatch."""
    provider_mock = AsyncMock()
    provider_mock.list_indices.return_value = {"indices": {"a": {}, "b": {}}}

    ProviderClass = _mk_provider_ctx(provider_mock)

    builder = NoSQLToolBuilder(
        db_helper_dispatch=lambda _t: ProviderClass,
        param_model_builder=param_model_builder,
        logger=logger,
    )

    tool_def = {
        "name": "es_list_indices",
        "description": "es",
        "operation": "list_indices",
    }
    connection_config = {"type": "elasticsearch", "hosts": ["http://localhost:9200"]}
    tool_params = {}

    tool_fn, _ = builder.build_fn_and_model(tool_def, connection_config, tool_params)
    res = await tool_fn()
    assert res == {"indices": {"a": {}, "b": {}}}
    provider_mock.list_indices.assert_awaited_once()


@pytest.mark.asyncio
async def test_es_get_index_mapping_dispatch(param_model_builder, logger):
    """Tests Elasticsearch get_index_mapping operation dispatch."""
    provider_mock = AsyncMock()
    provider_mock.get_index_mapping.return_value = {"mappings": {}}

    ProviderClass = _mk_provider_ctx(provider_mock)

    builder = NoSQLToolBuilder(
        db_helper_dispatch=lambda _t: ProviderClass,
        param_model_builder=param_model_builder,
        logger=logger,
    )

    tool_def = {
        "name": "es_get_mapping",
        "description": "es",
        "operation": "get_index_mapping",
    }
    connection_config = {"type": "elasticsearch"}
    tool_params = {"index": {"type": "string"}}

    tool_fn, _ = builder.build_fn_and_model(tool_def, connection_config, tool_params)
    res = await tool_fn(index="logs-*")
    assert res == {"mappings": {}}
    provider_mock.get_index_mapping.assert_awaited_once_with(index="logs-*")


@pytest.mark.asyncio
async def test_mongo_aggregate_dispatch(param_model_builder, logger):
    """Tests MongoDB aggregate operation dispatch."""
    provider_mock = AsyncMock()
    provider_mock.aggregate.return_value = [{"_id": None, "count": 10}]

    ProviderClass = _mk_provider_ctx(provider_mock)
    builder = NoSQLToolBuilder(
        db_helper_dispatch=lambda _t: ProviderClass,
        param_model_builder=param_model_builder,
        logger=logger,
    )

    tool_def = {"name": "mongo_agg", "description": "mongo", "operation": "aggregate"}
    connection_config = {
        "type": "mongodb",
        "uri": "mongodb://localhost/db",
        "database": "db",
    }
    tool_params = {"collection": {"type": "string"}, "pipeline": {"type": "array"}}

    tool_fn, _ = builder.build_fn_and_model(tool_def, connection_config, tool_params)
    pipeline = [{"$match": {"active": True}}, {"$count": "count"}]
    res = await tool_fn(collection="users", pipeline=pipeline, allowDiskUse=True)
    assert res == [{"_id": None, "count": 10}]
    provider_mock.aggregate.assert_awaited_once_with(
        collection="users", pipeline=pipeline, allowDiskUse=True
    )


@pytest.mark.asyncio
async def test_mongo_crud_dispatch(param_model_builder, logger):
    """Tests MongoDB CRUD operations dispatch."""
    provider_mock = AsyncMock()
    provider_mock.insert_one.return_value = {"inserted_id": "abc"}
    provider_mock.update_one.return_value = {
        "matched": 1,
        "modified": 1,
        "upserted_id": None,
    }
    provider_mock.delete_one.return_value = {"deleted": 1}
    provider_mock.bulk_write.return_value = {"nInserted": 1}

    ProviderClass = _mk_provider_ctx(provider_mock)
    builder = NoSQLToolBuilder(
        db_helper_dispatch=lambda _t: ProviderClass,
        param_model_builder=param_model_builder,
        logger=logger,
    )

    # insert_one
    tool_def_ins = {
        "name": "mongo_ins",
        "description": "mongo",
        "operation": "insert_one",
    }
    fn_ins, _ = builder.build_fn_and_model(
        tool_def_ins, {"type": "mongodb"}, {"collection": {}, "document": {}}
    )
    res_ins = await fn_ins(collection="users", document={"name": "Alice"})
    assert res_ins == {"inserted_id": "abc"}
    provider_mock.insert_one.assert_awaited_once_with(
        collection="users", document={"name": "Alice"}
    )

    # update_one
    tool_def_upd = {
        "name": "mongo_upd",
        "description": "mongo",
        "operation": "update_one",
    }
    fn_upd, _ = builder.build_fn_and_model(
        tool_def_upd,
        {"type": "mongodb"},
        {"collection": {}, "filter": {}, "update": {}, "upsert": {}},
    )
    res_upd = await fn_upd(
        collection="users", filter={"name": "A"}, update={"$set": {"x": 1}}, upsert=True
    )
    assert res_upd == {"matched": 1, "modified": 1, "upserted_id": None}
    provider_mock.update_one.assert_awaited_once_with(
        collection="users", filter={"name": "A"}, update={"$set": {"x": 1}}, upsert=True
    )

    # delete_one
    tool_def_del = {
        "name": "mongo_del",
        "description": "mongo",
        "operation": "delete_one",
    }
    fn_del, _ = builder.build_fn_and_model(
        tool_def_del, {"type": "mongodb"}, {"collection": {}, "filter": {}}
    )
    res_del = await fn_del(collection="users", filter={"name": "A"})
    assert res_del == {"deleted": 1}
    provider_mock.delete_one.assert_awaited_once_with(
        collection="users", filter={"name": "A"}
    )

    # bulk_write
    tool_def_bulk = {
        "name": "mongo_bulk",
        "description": "mongo",
        "operation": "bulk_write",
    }
    fn_bulk, _ = builder.build_fn_and_model(
        tool_def_bulk, {"type": "mongodb"}, {"collection": {}, "operations": {}}
    )
    ops = [{"insert_one": {"document": {"x": 1}}}]
    res_bulk = await fn_bulk(collection="users", operations=ops)
    assert res_bulk == {"nInserted": 1}
    provider_mock.bulk_write.assert_awaited_once_with(
        collection="users", operations=ops
    )


@pytest.mark.asyncio
async def test_fallback_to_query_when_operation_unknown(param_model_builder, logger):
    """Tests fallback to provider.query when operation is unknown."""
    provider_mock = AsyncMock()
    provider_mock.query.return_value = [{"id": 1}]

    ProviderClass = _mk_provider_ctx(provider_mock)

    builder = NoSQLToolBuilder(
        db_helper_dispatch=lambda _t: ProviderClass,
        param_model_builder=param_model_builder,
        logger=logger,
    )

    # Operation not implemented by provider (and not in builder's dispatch table)
    tool_def = {
        "name": "unknown_op",
        "description": "x",
        "operation": "totally_unknown",
    }
    connection_config = {"type": "mongodb"}
    tool_params = {"foo": {"type": "string"}}

    tool_fn, _ = builder.build_fn_and_model(tool_def, connection_config, tool_params)
    res = await tool_fn(foo="bar")

    assert res == [{"id": 1}]
    provider_mock.query.assert_awaited_once_with(foo="bar")

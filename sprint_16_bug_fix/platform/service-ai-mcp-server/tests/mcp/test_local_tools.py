"""Test suite for local tools in FastMCP server."""

from unittest.mock import AsyncMock, patch

import pytest
from fastmcp import FastMCP

from app.mcp import local_tools
from app.models.query import (
    DatabaseFlexibleWhere,
    DatabaseWhereClause,
    FieldSearchRequest,
)


@pytest.fixture
def server():
    """Fixture to create a FastMCP server instance."""
    return FastMCP(name="test")


@pytest.fixture
def registered_tools(server):
    """Fixture to register local tools and return a callable to get them."""
    local_tools.register_local_tools(server)

    async def get_tools():
        return await server.get_tools()

    return get_tools


class _DummyProvider:
    calls = []

    def __init__(self, config):
        self.config = config

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def query(self, **kwargs):
        _DummyProvider.calls.append(("query", kwargs))
        return [{"ok": True}]

    async def insert(self, **kwargs):
        _DummyProvider.calls.append(("insert", kwargs))
        # mimic provider return shape when not using RETURNING
        return {
            "rowcount": kwargs.get("values")
            and (len(kwargs["values"]) if isinstance(kwargs["values"], list) else 1),
            "last_inserted_primary_key": None,
        }

    async def update(self, **kwargs):
        _DummyProvider.calls.append(("update", kwargs))
        # mimic real provider guard: error if no WHERE and not allow_all
        if kwargs.get("where") is None and not kwargs.get("allow_all"):
            raise ValueError(
                "Refusing to UPDATE without WHERE. Set allow_all=True to override."
            )
        return {"rowcount": 1}

    async def delete(self, **kwargs):
        _DummyProvider.calls.append(("delete", kwargs))
        if kwargs.get("where") is None and not kwargs.get("allow_all"):
            raise ValueError(
                "Refusing to DELETE without WHERE. Set allow_all=True to override."
            )
        return {"rowcount": 1}


@pytest.fixture
def _patch_connector_and_connection():
    """Fixture to patch the data connector and connection service.

    Patches:
      - local_tools.get_data_connector -> _DummyProvider
      - ConnectionsServiceClient.get_connection -> canned postgres config
    """
    with patch(
        "app.mcp.local_tools.get_data_connector", return_value=_DummyProvider
    ) as p1, patch(
        "app.services.connections.ConnectionsServiceClient.get_connection",
        new_callable=AsyncMock,
    ) as p2:
        p2.return_value = {
            "type": "postgres",
            "config": {
                "type": "postgres",
                "host": "localhost",
                "port": 5432,
                "user": "u",
                "password": "p",
                "database": "db",
            },
        }
        yield p1, p2


@pytest.fixture(autouse=True)
def _reset_dummy_provider_calls():
    _DummyProvider.calls.clear()
    yield
    _DummyProvider.calls.clear()


@pytest.mark.asyncio
async def test_multiply(registered_tools):
    """Test the multiply tool."""
    tools = await registered_tools()
    result = tools["multiply"].fn(a=3, b=4)
    assert result == 12


@pytest.mark.asyncio
async def test_add(registered_tools):
    """Test the add tool."""
    tools = await registered_tools()
    result = tools["add"].fn(a=10, b=5)
    assert result == 15


@pytest.mark.asyncio
async def test_subtract(registered_tools):
    """Test the subtract tool."""
    tools = await registered_tools()
    result = tools["subtract"].fn(a=10, b=7)
    assert result == 3


@pytest.mark.asyncio
async def test_divide_success(registered_tools):
    """Test the divide tool with valid inputs."""
    tools = await registered_tools()
    result = tools["divide"].fn(a=8, b=2)
    assert result == 4.0


@pytest.mark.asyncio
async def test_divide_by_zero(registered_tools):
    """Test the divide tool with zero as the divisor."""
    tools = await registered_tools()
    with pytest.raises(ValueError, match="Cannot divide by zero"):
        await tools["divide"].fn(a=10, b=0)


@pytest.mark.asyncio
async def test_string_length(registered_tools):
    """Test the string_length tool."""
    tools = await registered_tools()
    result = tools["string_length"].fn(text="hello")
    assert result == 5


@pytest.mark.asyncio
async def test_reverse_string(registered_tools):
    """Test the reverse_string tool."""
    tools = await registered_tools()
    result = tools["string_reverser"].fn(text="hello")
    assert result == "olleh"


@pytest.mark.asyncio
@patch(
    "app.services.connections.ConnectionsServiceClient.get_connection",
    new_callable=AsyncMock,
)
@patch("app.providers.sql.SQLConnectionProvider.__aenter__", new_callable=AsyncMock)
@patch("app.providers.sql.SQLConnectionProvider.__aexit__", new_callable=AsyncMock)
async def test_query_database(
    mock_exit, mock_enter, mock_get_connection, registered_tools
):
    """Test the query_database tool with mocked connection and query."""
    tools = await registered_tools()

    # Mock the connection config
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

    # Mock the provider's query method
    mock_provider_instance = AsyncMock()
    mock_provider_instance.query.return_value = [{"id": 1, "name": "Test"}]
    mock_enter.return_value = mock_provider_instance

    where_clause = DatabaseWhereClause(field="id", condition="equals", value=1)

    result = await tools["query_database"].fn(
        connection_id="conn-123",
        from_table="users",
        select_fields=["id", "name"],
        where=where_clause,
        limit=1,
    )

    assert isinstance(result, list)
    assert result == [{"id": 1, "name": "Test"}]
    mock_provider_instance.query.assert_awaited_once_with(
        from_table="users",
        select_fields=["id", "name"],
        where=where_clause.model_dump(),
        limit=1,
    )


@pytest.mark.asyncio
@patch("app.services.data.DataServiceClient.get_all_indices", new_callable=AsyncMock)
async def test_elastic_local_get_all_indices(mock_get_all_indices, registered_tools):
    """Test the elastic_local_get_all_indices tool."""
    tools = await registered_tools()
    mock_get_all_indices.return_value = {"indices": ["a", "b"]}
    result = await tools["elastic_local_get_all_indices"].fn()
    assert result == {"indices": ["a", "b"]}
    mock_get_all_indices.assert_awaited_once_with()


@pytest.mark.asyncio
@patch("app.services.data.DataServiceClient.get_all_docs", new_callable=AsyncMock)
async def test_elastic_local_get_all_docs(mock_get_all_docs, registered_tools):
    """Test the elastic_local_get_all_docs tool."""
    tools = await registered_tools()
    mock_get_all_docs.return_value = {"docs": [{"id": "1"}]}
    result = await tools["elastic_local_get_all_docs"].fn(index="users", size=5)
    assert result == {"docs": [{"id": "1"}]}
    mock_get_all_docs.assert_awaited_once_with(index="users", size=5)


@pytest.mark.asyncio
@patch("app.services.data.DataServiceClient.get_doc_properties", new_callable=AsyncMock)
async def test_elastic_local_get_doc_properties(mock_get_doc_props, registered_tools):
    """Test the elastic_local_get_doc_properties tool."""
    tools = await registered_tools()
    mock_get_doc_props.return_value = {"properties": {"foo": "bar"}}
    result = await tools["elastic_local_get_doc_properties"].fn(
        index="users", doc_id="123"
    )
    assert result == {"properties": {"foo": "bar"}}
    mock_get_doc_props.assert_awaited_once_with(index="users", doc_id="123")


@pytest.mark.asyncio
@patch("app.services.data.DataServiceClient.create_document", new_callable=AsyncMock)
async def test_elastic_local_create_document(mock_create_doc, registered_tools):
    """Test the elastic_local_create_document tool."""
    tools = await registered_tools()
    payload = {"name": "Alice"}
    mock_create_doc.return_value = {"doc_id": "abc123"}
    result = await tools["elastic_local_create_document"].fn(
        index="users", document_body=payload
    )
    assert result == {"doc_id": "abc123"}
    mock_create_doc.assert_awaited_once_with(index="users", document_body=payload)


@pytest.mark.asyncio
@patch("app.services.data.DataServiceClient.update_document", new_callable=AsyncMock)
async def test_elastic_local_update_document(mock_update_doc, registered_tools):
    """Test the elastic_local_update_document tool."""
    tools = await registered_tools()
    payload = {"name": "Bob"}
    mock_update_doc.return_value = {"message": "Document updated successfully"}
    result = await tools["elastic_local_update_document"].fn(
        index="users", doc_id="xyz", document_body=payload
    )
    assert result == {"message": "Document updated successfully"}
    mock_update_doc.assert_awaited_once_with(
        index="users", doc_id="xyz", document_body=payload
    )


@pytest.mark.asyncio
@patch("app.services.data.DataServiceClient.search_docs", new_callable=AsyncMock)
async def test_elastic_local_search_docs(mock_search_docs, registered_tools):
    """Test the elastic_local_search_docs tool."""
    tools = await registered_tools()
    query = {"query": {"match_all": {}}}
    mock_search_docs.return_value = {"hits": {"total": 1, "hits": [{"_id": "1"}]}}
    result = await tools["elastic_local_search_docs"].fn(
        index="users", query_body=query
    )
    assert result == {"hits": {"total": 1, "hits": [{"_id": "1"}]}}
    mock_search_docs.assert_awaited_once_with(index="users", query_body=query)


@pytest.mark.asyncio
@patch("app.services.data.DataServiceClient.search_field", new_callable=AsyncMock)
async def test_elastic_local_search_field_builds_payload(
    mock_search_field, registered_tools
):
    """Test the elastic_local_search_field tool builds the correct payload."""
    tools = await registered_tools()
    req = FieldSearchRequest(
        path="name.keyword",
        operator="term",
        value="Alice",
        fuzziness=None,  # should be excluded
        case_insensitive=True,
        size=10,
        from_=5,  # alias -> "from"
    )
    expected_payload = req.model_dump(by_alias=True, exclude_none=True)

    mock_search_field.return_value = {"hits": {"total": 0, "hits": []}}
    result = await tools["elastic_local_search_field"].fn(
        index="users", field_request=req
    )

    assert result == {"hits": {"total": 0, "hits": []}}
    mock_search_field.assert_awaited_once_with(
        index="users", field_request=expected_payload
    )


@pytest.mark.asyncio
@patch("app.services.data.DataServiceClient.get_index_mapping", new_callable=AsyncMock)
async def test_elastic_local_get_index_mapping(mock_get_mapping, registered_tools):
    """Test the elastic_local_get_index_mapping tool."""
    tools = await registered_tools()
    mock_get_mapping.return_value = {
        "indices": ["users"],
        "mapping": {"properties": {"name": {"type": "keyword"}}},
    }
    result = await tools["elastic_local_get_index_mapping"].fn(index="users")
    assert result == {
        "indices": ["users"],
        "mapping": {"properties": {"name": {"type": "keyword"}}},
    }
    mock_get_mapping.assert_awaited_once_with(index="users")


@pytest.mark.asyncio
async def test_insert_database_calls_provider_and_returns(
    registered_tools, _patch_connector_and_connection
):
    """Test that insert_database calls the provider with correct args and returns."""
    tools = await registered_tools()

    out = await tools["insert_database"].fn(
        connection_id="c1",
        into_table="things",
        values=[{"name": "A"}, {"name": "B"}],
        returning=None,
        use_transaction=True,
    )

    assert out["rowcount"] == 2
    # verify the provider saw the right args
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
    """Ensure single DatabaseWhereClause is unwrapped to dict."""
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
    """Ensure list of DatabaseWhereClause is unwrapped to list of dicts."""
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
    """Ensure DatabaseFlexibleWhere is unwrapped to its expression."""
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
        where=flex,  # wraps the payload
        returning=None,
        use_transaction=True,
        allow_all=False,
    )

    assert out == {"rowcount": 1}
    op, args = _DummyProvider.calls[-1]
    assert op == "update"
    # _normalize_where should unwrap DatabaseFlexibleWhere.expression
    assert args["where"] == expression


@pytest.mark.asyncio
async def test_update_database_accepts_raw_dict_or_list_where(
    registered_tools, _patch_connector_and_connection
):
    """Ensure raw dict or list WHERE clauses pass through unchanged."""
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
    """Ensure allow_all=False (default) rejects None WHERE."""
    tools = await registered_tools()
    # Our dummy provider mimics the real provider guard and raises
    with pytest.raises(ValueError, match="Refusing to UPDATE without WHERE"):
        await tools["update_database"].fn(
            connection_id="c1",
            table_name="users",
            values={"x": 1},
            where=None,
            allow_all=False,  # default, but explicit here
        )


@pytest.mark.asyncio
async def test_delete_database_allow_all_true_bypasses_where(
    registered_tools, _patch_connector_and_connection
):
    """Ensure allow_all=True lets None WHERE pass through."""
    tools = await registered_tools()
    out = await tools["delete_database"].fn(
        connection_id="c1",
        from_table="users",
        where=None,
        allow_all=True,  # should pass through without error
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
    """Ensure None stays None after normalization."""
    tools = await registered_tools()
    out = await tools["update_database"].fn(
        connection_id="c1",
        table_name="users",
        values={"x": 2},
        where=None,
        allow_all=True,  # allow None to be used
    )
    assert out == {"rowcount": 1}
    assert _DummyProvider.calls[-1][1]["where"] is None

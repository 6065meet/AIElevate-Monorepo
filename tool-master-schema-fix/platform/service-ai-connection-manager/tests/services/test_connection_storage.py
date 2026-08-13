"""Tests for connection storage adapters."""

from unittest.mock import AsyncMock

import httpx
import pytest

from app.managers.exceptions import OrganizationNotFoundException
from app.services.connection_storage import (
    ElasticsearchConnectionStore,
    RelationalConnectionStore,
)

ORG_ID = "0a61fcee-6271-49b9-8493-000000000001"
CONNECTION_ID = "be13dc0d-2f21-492f-b157-89c835a7b710"


@pytest.mark.asyncio
async def test_relational_create_connection_without_org_uses_single_row_create():
    """Connections without organizations do not require a transaction."""
    client = AsyncMock()
    client.create_row = AsyncMock(return_value={"id": CONNECTION_ID})
    store = RelationalConnectionStore(client)
    data = {"name": "Test", "type": "sql", "config": {}}

    result = await store.create_connection(data)

    assert result == CONNECTION_ID
    client.create_row.assert_awaited_once_with("connection", data)
    client.execute_transaction.assert_not_awaited()


@pytest.mark.asyncio
async def test_relational_create_connection_creates_bridge_when_org_id_present():
    """Relational creates should populate the bridge atomically."""
    client = AsyncMock()
    client.get_row = AsyncMock(return_value={"id": ORG_ID})
    client.execute_transaction = AsyncMock(
        return_value={
            "operations_applied": 2,
            "rows": [
                {"id": CONNECTION_ID, "table": "connection", "data": {}},
                {"id": "bridge-uuid", "table": "organization_connection", "data": {}},
            ],
        }
    )
    store = RelationalConnectionStore(client)
    data = {"name": "Test", "type": "sql", "config": {}}

    connection_id = await store.create_connection(data, org_id=ORG_ID)

    assert connection_id == CONNECTION_ID
    client.get_row.assert_awaited_once_with("organization", ORG_ID)
    client.execute_transaction.assert_awaited_once_with(
        [
            {
                "operation": "create",
                "table": "connection",
                "data": data,
                "children": [
                    {
                        "operation": "create",
                        "table": "organization_connection",
                        "relationship": "organizations",
                        "data": {"organization_id": ORG_ID},
                    }
                ],
            }
        ]
    )


@pytest.mark.asyncio
async def test_relational_create_rejects_missing_organization_before_writing():
    """A missing organization must not leave an orphan connection."""
    request = httpx.Request("GET", f"http://test/organization/{ORG_ID}")
    response = httpx.Response(404, request=request)
    client = AsyncMock()
    client.get_row = AsyncMock(
        side_effect=httpx.HTTPStatusError(
            "not found", request=request, response=response
        )
    )
    store = RelationalConnectionStore(client)

    with pytest.raises(
        OrganizationNotFoundException, match="Organization .* not found"
    ):
        await store.create_connection(
            {"name": "Test", "type": "sql", "config": {}}, org_id=ORG_ID
        )

    client.create_row.assert_not_awaited()
    client.execute_transaction.assert_not_awaited()


@pytest.mark.asyncio
async def test_relational_update_adds_new_bridge_atomically():
    """An update and its new organization bridge commit together."""
    client = AsyncMock()
    client.get_row = AsyncMock(return_value={"id": ORG_ID})
    client.query_table = AsyncMock(return_value={"items": [], "total": 0})
    store = RelationalConnectionStore(client)
    data = {"name": "Updated"}

    await store.update_connection(CONNECTION_ID, data, org_id=ORG_ID)

    client.execute_transaction.assert_awaited_once_with(
        [
            {
                "operation": "update",
                "table": "connection",
                "id": CONNECTION_ID,
                "data": data,
                "children": [
                    {
                        "operation": "create",
                        "table": "organization_connection",
                        "relationship": "organizations",
                        "data": {"organization_id": ORG_ID},
                    }
                ],
            }
        ]
    )
    client.update_row.assert_not_awaited()


@pytest.mark.asyncio
async def test_relational_update_without_org_updates_connection_directly():
    """Updates without organizations use the single-row endpoint."""
    client = AsyncMock()
    store = RelationalConnectionStore(client)
    data = {"name": "Updated"}

    await store.update_connection(CONNECTION_ID, data)

    client.update_row.assert_awaited_once_with("connection", CONNECTION_ID, data)
    client.execute_transaction.assert_not_awaited()


@pytest.mark.asyncio
async def test_relational_update_with_existing_bridge_updates_directly():
    """An existing bridge does not trigger a duplicate transaction."""
    client = AsyncMock()
    client.get_row = AsyncMock(return_value={"id": ORG_ID})
    client.query_table = AsyncMock(return_value={"items": [{"id": "bridge"}]})
    store = RelationalConnectionStore(client)
    data = {"name": "Updated"}

    await store.update_connection(CONNECTION_ID, data, org_id=ORG_ID)

    client.update_row.assert_awaited_once_with("connection", CONNECTION_ID, data)
    client.execute_transaction.assert_not_awaited()


@pytest.mark.asyncio
async def test_relational_bridge_is_not_duplicated_when_present():
    """Existing organization_connection rows should not be recreated."""
    client = AsyncMock()
    client.query_table = AsyncMock(return_value={"items": [{"id": "bridge"}]})
    store = RelationalConnectionStore(client)

    await store.ensure_organization_connection(ORG_ID, CONNECTION_ID)

    client.create_row.assert_not_awaited()


@pytest.mark.asyncio
async def test_relational_bridge_is_created_when_absent():
    """A missing organization bridge is created once."""
    client = AsyncMock()
    client.query_table = AsyncMock(return_value={"items": [], "total": 0})
    store = RelationalConnectionStore(client)

    await store.ensure_organization_connection(ORG_ID, CONNECTION_ID)

    client.create_row.assert_awaited_once_with(
        "organization_connection",
        {"organization_id": ORG_ID, "connection_id": CONNECTION_ID},
    )


@pytest.mark.asyncio
async def test_relational_get_connection_normalizes_row_envelope():
    """Relational row responses are converted to connection document envelopes."""
    client = AsyncMock()
    client.get_row = AsyncMock(
        return_value={
            "id": CONNECTION_ID,
            "table": "connection",
            "data": {"name": "Test", "type": "sql", "config": {}},
        }
    )
    store = RelationalConnectionStore(client)

    result = await store.get_connection(CONNECTION_ID)

    assert result == {
        "id": CONNECTION_ID,
        "properties": {"name": "Test", "type": "sql", "config": {}},
    }


@pytest.mark.asyncio
async def test_relational_list_connections_normalizes_and_pages_rows():
    """Relational list responses should expose connection fields, not row envelopes."""
    client = AsyncMock()
    client.query_table = AsyncMock(
        return_value={
            "items": [
                {
                    "id": "connection-uuid",
                    "table": "connection",
                    "data": {"name": "Test", "type": "sql", "config": {}},
                }
            ]
        }
    )
    store = RelationalConnectionStore(client)

    result = await store.list_connections(
        page=2,
        page_size=25,
        sort_by="name",
        sort_direction="asc",
    )

    assert result == [
        {
            "id": "connection-uuid",
            "name": "Test",
            "type": "sql",
            "config": {},
        }
    ]
    client.query_table.assert_awaited_once_with(
        "connection",
        order_by=[{"field": "name", "direction": "asc"}],
        page=2,
        page_size=25,
    )


@pytest.mark.asyncio
async def test_relational_list_connection_settings_returns_items():
    """Connection settings are read from the registered seed table."""
    settings = [{"id": "postgres", "name": "PostgreSQL"}]
    client = AsyncMock()
    client.list_rows = AsyncMock(return_value={"items": settings})
    store = RelationalConnectionStore(client)

    result = await store.list_connection_settings(100)

    assert result == settings
    client.list_rows.assert_awaited_once_with(
        "connection_configuration", page=1, page_size=100
    )


@pytest.mark.asyncio
async def test_validate_organization_reraises_unexpected_http_error():
    """Unexpected relational-data failures preserve their HTTP status."""
    request = httpx.Request("GET", f"http://test/organization/{ORG_ID}")
    response = httpx.Response(500, request=request)
    error = httpx.HTTPStatusError(
        "internal server error", request=request, response=response
    )
    client = AsyncMock()
    client.get_row = AsyncMock(side_effect=error)
    store = RelationalConnectionStore(client)

    with pytest.raises(httpx.HTTPStatusError) as exc_info:
        await store.validate_organization(ORG_ID)

    assert exc_info.value is error


@pytest.mark.asyncio
async def test_elasticsearch_list_connections_returns_empty_when_no_hits():
    """Elasticsearch store returns empty list when response lacks hits."""
    client = AsyncMock()
    client.search_docs = AsyncMock(return_value={})
    store = ElasticsearchConnectionStore(client, "connections", "organizations")

    result = await store.list_connections(size=10)

    assert result == []
    client.search_docs.assert_awaited_once()


@pytest.mark.asyncio
async def test_es_get_connections_by_ids_uses_ids_query_with_bounded_size():
    """ES bulk read uses an ids query sized to the request so nothing truncates."""
    data = AsyncMock()
    data.search_docs = AsyncMock(
        return_value={"hits": {"hits": [{"_id": "a", "_source": {"name": "A"}}]}}
    )
    store = ElasticsearchConnectionStore(data, "connections", "organizations")

    result = await store.get_connections_by_ids(["a", "b"])

    assert result == [{"_id": "a", "_source": {"name": "A"}}]
    data.search_docs.assert_awaited_once_with(
        "connections", {"query": {"ids": {"values": ["a", "b"]}}, "size": 2}
    )


@pytest.mark.asyncio
async def test_es_get_connections_by_ids_empty_skips_query():
    """No IDs means no query and an empty result."""
    data = AsyncMock()
    store = ElasticsearchConnectionStore(data, "connections", "organizations")

    result = await store.get_connections_by_ids([])

    assert result == []
    data.search_docs.assert_not_awaited()


@pytest.mark.asyncio
async def test_relational_get_connections_by_ids_uses_in_filter_bounded_page_size():
    """Relational bulk read uses an `in` filter sized to the request."""
    client = AsyncMock()
    client.query_table = AsyncMock(
        return_value={"items": [{"id": "a", "data": {"name": "A"}}], "total": 1}
    )
    store = RelationalConnectionStore(client)

    result = await store.get_connections_by_ids(["a", "b"])

    assert result == [{"name": "A", "id": "a"}]
    client.query_table.assert_awaited_once_with(
        "connection",
        filters=[{"field": "id", "operator": "in", "value": ["a", "b"]}],
        page=1,
        page_size=2,
    )


@pytest.mark.asyncio
async def test_relational_get_connections_by_ids_empty_skips_query():
    """No IDs means no query and an empty result."""
    client = AsyncMock()
    store = RelationalConnectionStore(client)

    result = await store.get_connections_by_ids([])

    assert result == []
    client.query_table.assert_not_awaited()

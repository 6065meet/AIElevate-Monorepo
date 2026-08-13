"""Tests for relational feature-flag routing in ConnectionManager."""

from datetime import datetime, timezone
from unittest.mock import ANY, AsyncMock, MagicMock

import httpx
import pytest

from app.managers.connections import ConnectionManager
from app.managers.exceptions import ConnectionNotFoundException
from app.models.connections import ConnectionCreateRequest, ConnectionListResponse

ORG_ID = "0a61fcee-6271-49b9-8493-000000000001"
CONNECTION_ID = "be13dc0d-2f21-492f-b157-89c835a7b710"


@pytest.fixture
def relational_manager():
    """Create a connection manager forced onto relational storage."""
    manager = ConnectionManager()
    manager._use_relational_db = AsyncMock(return_value=True)
    manager.relational_store = AsyncMock()
    manager.logger = MagicMock()
    return manager


@pytest.mark.asyncio
async def test_create_connection_uses_relational_store_and_org_bridge(
    relational_manager,
):
    """Feature-enabled creates use relational store and pass optional org_id."""
    request = ConnectionCreateRequest(
        name="Relational SQL",
        type="sql",
        frequency="daily",
        time="03:00:00",
        org_id=ORG_ID,
        config={
            "host": "localhost",
            "port": 5432,
            "user": "admin",
            "password": "secret",
            "database": "main",
        },
    )
    relational_manager.relational_store.create_connection.return_value = CONNECTION_ID
    relational_manager.relational_store.get_connection.return_value = {
        "id": CONNECTION_ID,
        "properties": {
            "name": "Relational SQL",
            "type": "sql",
            "frequency": "daily",
            "time": "03:00:00",
            "config": {
                "host": "localhost",
                "port": 5432,
                "user": "admin",
                "password": relational_manager.crypto.encrypt("secret"),
                "database": "main",
            },
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "error": None,
        },
    }

    result = await relational_manager.create_connection(request)

    assert result.id == CONNECTION_ID
    persisted = relational_manager.relational_store.create_connection.call_args[0][0]
    assert "org_id" not in persisted
    assert persisted["config"]["password"] != "secret"
    relational_manager.relational_store.create_connection.assert_awaited_once()
    assert relational_manager.relational_store.create_connection.call_args[0][1] == (
        ORG_ID
    )


@pytest.mark.asyncio
async def test_update_connection_uses_relational_store_with_org_id(
    relational_manager,
):
    """Feature-enabled updates pass org_id to storage without persisting it."""
    request = ConnectionCreateRequest(
        name="Relational SQL",
        type="sql",
        frequency="daily",
        time="03:00:00",
        org_id=ORG_ID,
        config={
            "host": "localhost",
            "port": 5432,
            "user": "admin",
            "password": "secret",
            "database": "main",
        },
    )
    relational_manager.relational_store.get_connection.return_value = {
        "id": CONNECTION_ID,
        "properties": {
            "name": "Relational SQL",
            "type": "sql",
            "frequency": "daily",
            "time": "03:00:00",
            "config": {
                "host": "localhost",
                "port": 5432,
                "user": "admin",
                "password": relational_manager.crypto.encrypt("secret"),
                "database": "main",
            },
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        },
    }

    await relational_manager.update_connection(CONNECTION_ID, request)

    update_data = relational_manager.relational_store.update_connection.call_args[0][1]
    assert "org_id" not in update_data
    relational_manager.relational_store.update_connection.assert_awaited_once()
    assert relational_manager.relational_store.update_connection.call_args[0][2] == (
        ORG_ID
    )


@pytest.mark.asyncio
async def test_get_connection_rejects_malformed_relational_id(relational_manager):
    """Malformed relational IDs are exposed as missing connections."""
    with pytest.raises(ConnectionNotFoundException, match="not found"):
        await relational_manager.get_connection("not-a-uuid")

    relational_manager.relational_store.get_connection.assert_not_awaited()


@pytest.mark.asyncio
async def test_delete_connection_rejects_malformed_relational_id(relational_manager):
    """DELETE treats malformed relational IDs as missing connections."""
    with pytest.raises(ConnectionNotFoundException, match="not found"):
        await relational_manager.delete_connection("not-a-uuid")

    relational_manager.relational_store.delete_connection.assert_not_awaited()


@pytest.mark.asyncio
async def test_get_connection_maps_relational_404(relational_manager):
    """A relational row miss is translated to the public not-found exception."""
    request = httpx.Request("GET", f"http://test/connection/{CONNECTION_ID}")
    response = httpx.Response(404, request=request)
    relational_manager.relational_store.get_connection.side_effect = (
        httpx.HTTPStatusError("not found", request=request, response=response)
    )

    with pytest.raises(ConnectionNotFoundException, match=CONNECTION_ID):
        await relational_manager.get_connection(CONNECTION_ID)


@pytest.mark.asyncio
async def test_delete_connection_maps_relational_404(relational_manager):
    """A relational DELETE miss is translated to the public not-found exception."""
    request = httpx.Request("DELETE", f"http://test/connection/{CONNECTION_ID}")
    response = httpx.Response(404, request=request)
    relational_manager.relational_store.delete_connection.side_effect = (
        httpx.HTTPStatusError("not found", request=request, response=response)
    )

    with pytest.raises(ConnectionNotFoundException, match=CONNECTION_ID):
        await relational_manager.delete_connection(CONNECTION_ID)


@pytest.mark.asyncio
async def test_delete_connection_reraises_unexpected_relational_http_error(
    relational_manager,
):
    """Unexpected relational DELETE statuses remain available to callers."""
    request = httpx.Request("DELETE", f"http://test/connection/{CONNECTION_ID}")
    response = httpx.Response(500, request=request)
    error = httpx.HTTPStatusError(
        "internal server error", request=request, response=response
    )
    relational_manager.relational_store.delete_connection.side_effect = error

    with pytest.raises(httpx.HTTPStatusError) as exc_info:
        await relational_manager.delete_connection(CONNECTION_ID)

    assert exc_info.value is error


@pytest.mark.asyncio
async def test_connection_error_side_effect_uses_relational_store(
    relational_manager,
):
    """Feature-enabled error side effects update relational storage."""
    relational_manager.relational_store.get_connection.return_value = {
        "id": CONNECTION_ID,
        "properties": {
            "name": "Relational SQL",
            "type": "sql",
            "frequency": "daily",
            "time": "03:00:00",
            "config": {
                "host": "localhost",
                "port": 5432,
                "user": "admin",
                "password": relational_manager.crypto.encrypt("secret"),
                "database": "main",
            },
        },
    }

    await relational_manager.add_connection_error(CONNECTION_ID, "failed")

    relational_manager.relational_store.update_connection_error.assert_awaited_once()
    args = relational_manager.relational_store.update_connection_error.call_args[0]
    assert args[0] == CONNECTION_ID
    assert args[1] == "failed"


@pytest.mark.asyncio
async def test_list_connections_returns_valid_rows_and_warns_for_invalid_rows(
    relational_manager,
):
    """One invalid relational row must not hide valid connections."""
    relational_manager.relational_store.list_connections.return_value = [
        {
            "id": "valid-connection",
            "name": "Valid SQL",
            "type": "sql",
            "frequency": "daily",
            "time": "03:00:00",
            "config": {
                "host": "localhost",
                "port": 5432,
                "user": "admin",
                "password": "secret",
                "database": "main",
            },
        },
        {
            "id": "invalid-connection",
            "type": "sql",
            "frequency": "daily",
            "time": "not-a-time",
            "config": {},
        },
    ]

    result = await relational_manager.get_all_connections(
        page=2,
        page_size=25,
        sort_by="name",
        sort_direction="asc",
        size=50,
    )

    assert isinstance(result, ConnectionListResponse)
    assert [connection.id for connection in result.connections] == ["valid-connection"]
    relational_manager.relational_store.list_connections.assert_awaited_once_with(
        page=2,
        page_size=25,
        sort_by="name",
        sort_direction="asc",
    )
    relational_manager.logger.warning.assert_any_call(
        "Skipping connection that failed response validation",
        connection_id="invalid-connection",
        validation_errors=ANY,
    )


@pytest.mark.asyncio
async def test_get_connections_by_ids_relational_dedupes_and_hydrates(
    relational_manager,
):
    """Bulk-by-ids reads the relational store, dedupes IDs, and decrypts secrets."""
    relational_manager.relational_store.get_connections_by_ids.return_value = [
        {
            "id": CONNECTION_ID,
            "name": "Relational SQL",
            "type": "sql",
            "frequency": "daily",
            "time": "03:00:00",
            "config": {
                "host": "localhost",
                "port": 5432,
                "user": "admin",
                "password": relational_manager.crypto.encrypt("secret"),
                "database": "main",
            },
        }
    ]

    result = await relational_manager.get_connections_by_ids(
        [CONNECTION_ID, CONNECTION_ID]
    )

    assert isinstance(result, ConnectionListResponse)
    assert [c.id for c in result.connections] == [CONNECTION_ID]
    assert result.connections[0].config.password == "secret"
    relational_manager.relational_store.get_connections_by_ids.assert_awaited_once_with(
        [CONNECTION_ID]
    )


@pytest.mark.asyncio
async def test_get_connections_by_ids_empty_short_circuits(relational_manager):
    """An empty ID list returns empty without touching the store."""
    result = await relational_manager.get_connections_by_ids([])

    assert result.connections == []
    relational_manager.relational_store.get_connections_by_ids.assert_not_awaited()


@pytest.mark.asyncio
async def test_get_connections_by_ids_uses_es_store_when_flag_disabled():
    """Flag-disabled bulk read hits the Elasticsearch store."""
    manager = ConnectionManager()
    manager._use_relational_db = AsyncMock(return_value=False)
    manager.es_store = AsyncMock()
    manager.logger = MagicMock()
    manager.es_store.get_connections_by_ids.return_value = [
        {
            "_id": CONNECTION_ID,
            "_source": {
                "name": "ES SQL",
                "type": "sql",
                "frequency": "daily",
                "time": "03:00:00",
                "config": {
                    "host": "localhost",
                    "port": 5432,
                    "user": "admin",
                    "password": manager.crypto.encrypt("secret"),
                    "database": "main",
                },
            },
        }
    ]

    result = await manager.get_connections_by_ids([CONNECTION_ID])

    assert [c.id for c in result.connections] == [CONNECTION_ID]
    manager.es_store.get_connections_by_ids.assert_awaited_once_with([CONNECTION_ID])


@pytest.mark.asyncio
async def test_create_connection_rejects_non_uuid_org_id_when_relational(
    relational_manager,
):
    """Non-UUID org_id raises ValueError when the relational-DB flag is active."""
    request = ConnectionCreateRequest(
        name="Relational SQL",
        type="sql",
        frequency="daily",
        time="03:00:00",
        org_id="not-a-uuid",  # valid at model level, invalid for relational backend
        config={
            "host": "localhost",
            "port": 5432,
            "user": "admin",
            "password": "secret",
            "database": "main",
        },
    )

    with pytest.raises(ValueError, match="org_id must be a valid UUID"):
        await relational_manager.create_connection(request)

    relational_manager.relational_store.create_connection.assert_not_awaited()


@pytest.mark.asyncio
async def test_update_connection_rejects_non_uuid_org_id_when_relational(
    relational_manager,
):
    """Update rejects non-UUID org_id when the relational-DB flag is active."""
    request = ConnectionCreateRequest(
        name="Relational SQL",
        type="sql",
        frequency="daily",
        time="03:00:00",
        # valid at model level, invalid for relational backend
        org_id="plain-string-org",
        config={
            "host": "localhost",
            "port": 5432,
            "user": "admin",
            "password": "secret",
            "database": "main",
        },
    )

    with pytest.raises(ValueError, match="org_id must be a valid UUID"):
        await relational_manager.update_connection(CONNECTION_ID, request)

    relational_manager.relational_store.update_connection.assert_not_awaited()

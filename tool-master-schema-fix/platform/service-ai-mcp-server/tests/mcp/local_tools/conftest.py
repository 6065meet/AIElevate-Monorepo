"""Pytest conftest for local tools tests."""

from unittest.mock import AsyncMock, patch

import pytest
from fastmcp import FastMCP

from app.mcp import local_tools


@pytest.fixture
def server():
    """Fixture to create a FastMCP server instance."""
    return FastMCP(name="test")


@pytest.fixture
def registered_tools(server):
    """Register all local tools once per test module and expose an async getter.

    Assumes app.mcp.local_tools exposes register_local_tools(server).
    """
    local_tools.register_local_tools(server)

    async def get_tools():
        return {tool.name: tool for tool in await server.list_tools()}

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
        return {
            "rowcount": kwargs.get("values")
            and (len(kwargs["values"]) if isinstance(kwargs["values"], list) else 1),
            "last_inserted_primary_key": None,
        }

    async def update(self, **kwargs):
        _DummyProvider.calls.append(("update", kwargs))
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


@pytest.fixture(autouse=True)
def _reset_dummy_provider_calls():
    _DummyProvider.calls.clear()
    yield
    _DummyProvider.calls.clear()


@pytest.fixture
def _patch_connector_and_connection():
    """Patch the data connector + connection lookup for database tools.

    Adjust the patch target if get_data_connector lives elsewhere.
    """
    with patch(
        "app.mcp.local_tools.database.get_data_connector",  # <- update if needed
        return_value=_DummyProvider,
    ) as p1, patch(
        "library_ai_connections_client.connections_service_client.ConnectionsServiceClient.get_connection",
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

"""Tests for the DynamicToolRegistrar orchestration logic."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastmcp import FastMCP

from app.mcp.registrar import DynamicToolRegistrar


@pytest.mark.asyncio
async def test_register_all_tools_calls_local_and_remote(sample_api_tool):
    """Test that register_all_tools calls local registration and then remote."""
    server = FastMCP("test")
    tool_a = MagicMock()
    tool_a.name = "tool_a"
    tool_b = MagicMock()
    tool_b.name = "tool_b"
    server.list_tools = AsyncMock(return_value=[tool_a, tool_b])
    server.remove_tool = MagicMock()

    tools_client = AsyncMock()
    tools_client.export_tools.return_value = {"tools": [sample_api_tool]}

    conn_client = AsyncMock()

    registrar = DynamicToolRegistrar(tools_client, conn_client, server)

    registrar.register_local_tools = MagicMock()
    registrar._register_remote_tool = AsyncMock()

    await registrar.register_all_tools()

    registrar.register_local_tools.assert_called_once()
    registrar._register_remote_tool.assert_called_once_with(sample_api_tool)
    server.remove_tool.assert_any_call("tool_a")
    server.remove_tool.assert_any_call("tool_b")


@pytest.mark.asyncio
async def test_register_remote_tool_unsupported_type_logs(caplog):
    """Registrar should log and skip unsupported tool types instead of raising."""
    registrar = DynamicToolRegistrar(AsyncMock(), AsyncMock(), FastMCP("test"))

    invalid_tool = {
        "name": "bad_tool",
        "description": "Invalid type",
        "type": "unsupported_type",
        "connection_id": "abc",
        "params": {},
    }

    with caplog.at_level("ERROR"):
        await registrar._register_remote_tool(invalid_tool)

    assert any(
        "Unsupported tool type: unsupported_type. Skipping." in message
        for message in caplog.messages
    )


@pytest.mark.asyncio
async def test_register_tool_missing_connection_id_logs(caplog):
    """Tools without a connection_id should log an error and be skipped."""
    tool = {
        "name": "tool_x",
        "description": "Missing conn ID",
        "type": "api",
        "params": {},
    }

    registrar = DynamicToolRegistrar(MagicMock(), MagicMock(), FastMCP("test"))

    with caplog.at_level("ERROR"):
        await registrar._register_remote_tool(tool)

    assert any("Missing 'connection_id'" in message for message in caplog.messages)


def test_register_local_tools_delegates_correctly():
    """Ensure register_local_tools() delegates to the local tool module."""
    registrar = DynamicToolRegistrar(MagicMock(), MagicMock(), FastMCP("test"))

    with patch("app.mcp.registrar.local_tools.register_local_tools") as mock_register:
        registrar.register_local_tools()
        mock_register.assert_called_once()


@pytest.mark.asyncio
async def test_register_remote_tool_adds_tool(sample_api_tool):
    """Test that _register_remote_tool adds a tool to the server."""
    server = MagicMock()
    server.add_tool = MagicMock()
    conn_service = AsyncMock()
    conn_service.get_connection.return_value = {
        "config": {"url": "https://fake.url", "headers": {}}
    }

    registrar = DynamicToolRegistrar(AsyncMock(), conn_service, server)

    await registrar._register_remote_tool(sample_api_tool)

    server.add_tool.assert_called_once()
    tool_added = server.add_tool.call_args[0][0]
    assert tool_added.name == sample_api_tool["name"]
    assert tool_added.description == sample_api_tool["description"]
    assert tool_added.parameters["type"] == "object"


@pytest.mark.asyncio
async def test_resolve_connection_returns_expected_value():
    """Test that _resolve_connection fetches connection info correctly."""
    conn_client = AsyncMock()
    conn_client.get_connection.return_value = {"type": "api", "config": {}}

    registrar = DynamicToolRegistrar(MagicMock(), conn_client, FastMCP("test"))
    tool_def = {"connection_id": "abc"}

    result = await registrar._resolve_connection(tool_def)
    assert result == {"type": "api", "config": {}}
    conn_client.get_connection.assert_awaited_once_with("abc")


@pytest.mark.asyncio
async def test_register_tool_missing_params_logs(caplog):
    """Tools without params should log an error and be skipped."""
    tool = {
        "name": "tool_y",
        "description": "Missing params",
        "type": "api",
        "connection_id": "abc",
    }

    conn_service = AsyncMock()
    conn_service.get_connection.return_value = {
        "config": {"url": "https://fake"},
        "type": "api",
    }

    registrar = DynamicToolRegistrar(MagicMock(), conn_service, FastMCP("test"))

    with caplog.at_level("ERROR"):
        await registrar._register_remote_tool(tool)

    assert any("Missing 'params'" in message for message in caplog.messages)


@pytest.mark.asyncio
async def test_resolve_connection_retry_and_log(caplog):
    """Registrar should retry and then log an error if connection service fails."""
    failing_conn_client = AsyncMock()
    failing_conn_client.get_connection.side_effect = Exception("Temporary failure")

    registrar = DynamicToolRegistrar(MagicMock(), failing_conn_client, FastMCP("test"))

    tool = {
        "name": "tool_retry",
        "description": "Retry test",
        "type": "api",
        "connection_id": "abc",
        "params": {},
    }

    with caplog.at_level("ERROR"):
        await registrar._register_remote_tool(tool)

    assert any("Failed to resolve connection after" in m for m in caplog.messages)
    assert any("Skipping tool." in m for m in caplog.messages)


@pytest.mark.asyncio
async def test_register_all_tools_skips_failed_tools():
    """Registrar should continue registering tools even if some fail."""
    tool1 = {
        "name": "good_tool",
        "description": "valid",
        "type": "api",
        "connection_id": "abc",
        "params": {"uri": {"value": "/ok"}, "method": {"value": "GET"}},
    }
    tool2 = {
        "name": "bad_tool",
        "description": "unsupported type",
        "type": "unknown",
        "connection_id": "def",
        "params": {},
    }

    server = AsyncMock()
    tools_client = AsyncMock()
    tools_client.export_tools.return_value = {"tools": [tool1, tool2]}

    conn_client = AsyncMock()
    conn_client.get_connection.return_value = {
        "type": "api",
        "config": {"url": "http://example.com"},
    }

    registrar = DynamicToolRegistrar(tools_client, conn_client, server)

    with patch.object(registrar, "register_local_tools"):
        await registrar.register_all_tools()

    server.add_tool.assert_called_once()  # Only good_tool should be added


@pytest.mark.asyncio
async def test_register_all_tools_handles_empty_tool_list():
    """Registrar should not fail if export_tools returns no tools."""
    server = AsyncMock()
    tool = MagicMock()
    tool.name = "existing"
    server.list_tools.return_value = [tool]
    tools_client = AsyncMock()
    tools_client.export_tools.return_value = {}  # Simulate bad/malformed response
    conn_client = AsyncMock()

    registrar = DynamicToolRegistrar(tools_client, conn_client, server)
    registrar.register_local_tools = MagicMock()
    registrar._register_remote_tool = AsyncMock()

    await registrar.register_all_tools()

    registrar.register_local_tools.assert_called_once()
    registrar._register_remote_tool.assert_not_called()  # Nothing to register
    server.remove_tool.assert_any_call("existing")


@pytest.mark.asyncio
async def test_register_all_tools_continues_on_partial_failure(caplog):
    """Registrar should continue even if some fail during registration."""

    def dummy_tool_fn(**kwargs):
        return "ok"

    good_tool = {
        "name": "good_tool",
        "description": "valid",
        "type": "api",
        "connection_id": "abc",
        "params": {"uri": {"value": "/ok"}, "method": {"value": "GET"}},
    }
    bad_tool = {
        "name": "bad_tool",
        "description": "broken",
        "type": "api",
        "connection_id": "abc",
        "params": {"uri": {"value": "/fail"}, "method": {"value": "GET"}},
    }

    server = AsyncMock()
    tools_client = AsyncMock()
    tools_client.export_tools.return_value = {"tools": [good_tool, bad_tool]}

    conn_client = AsyncMock()
    conn_client.get_connection.return_value = {
        "type": "api",
        "config": {"url": "http://example.com"},
    }

    registrar = DynamicToolRegistrar(tools_client, conn_client, server)
    registrar.register_local_tools = MagicMock()

    mock_param_model = MagicMock()
    mock_param_model.model_json_schema.return_value = {"type": "object"}

    with patch.object(
        registrar.builders["api"],
        "build_fn_and_model",
        side_effect=[(dummy_tool_fn, mock_param_model), Exception("boom")],
    ):
        await registrar.register_all_tools()

    server.add_tool.assert_called_once()
    assert any("Failed to register tool bad_tool" in m for m in caplog.messages)


@pytest.mark.asyncio
async def test_register_all_tools_handles_missing_tools_key():
    """Registrar should handle when 'tools' key is missing in response."""
    server = AsyncMock()
    server.list_tools.return_value = []
    tools_client = AsyncMock()
    tools_client.export_tools.return_value = {"unexpected": []}  # No 'tools' key
    conn_client = AsyncMock()

    registrar = DynamicToolRegistrar(tools_client, conn_client, server)
    registrar.register_local_tools = MagicMock()
    registrar._register_remote_tool = AsyncMock()

    await registrar.register_all_tools()

    registrar._register_remote_tool.assert_not_called()

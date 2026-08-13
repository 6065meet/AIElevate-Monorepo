"""Test cases for the main application module."""

from unittest.mock import AsyncMock, patch

import pytest
from httpx import ASGITransport, AsyncClient
from starlette.applications import Starlette
from starlette.routing import Route

from app.main import health_check, list_tools, refresh_tools


@pytest.fixture
def test_app():
    """Create a Starlette app that includes only the MCP custom routes for testing."""
    return Starlette(
        routes=[
            Route("/health", health_check, methods=["GET"]),
            Route("/refresh-tools", refresh_tools, methods=["POST"]),
            Route("/tools", list_tools, methods=["GET"]),
        ]
    )


@pytest.mark.asyncio
async def test_health_check(test_app):
    """Test the health check endpoint."""
    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@pytest.mark.asyncio
@patch("app.main.registrar.register_all_tools", new_callable=AsyncMock)
async def test_refresh_tools(mock_register, test_app):
    """Test the refresh tools endpoint."""
    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post("/refresh-tools")
    mock_register.assert_awaited_once()
    assert response.status_code == 200
    assert response.json() == {"status": "refreshed"}


@pytest.mark.asyncio
@patch("app.main.server.run_async", new_callable=AsyncMock)
@patch("app.main.registrar.register_all_tools", new_callable=AsyncMock)
async def test_bootstrap_registers_tools(mock_register, mock_run_async):
    """Test the bootstrap function registers tools and starts the server."""
    from app.main import bootstrap

    await bootstrap()
    mock_register.assert_awaited_once()
    mock_run_async.assert_awaited_once()


@pytest.mark.asyncio
@patch("app.main.server.get_tools", new_callable=AsyncMock)
@patch("app.main.registrar.register_all_tools", new_callable=AsyncMock)
async def test_list_tools(mock_register, mock_get_tools, test_app):
    """Test the list tools endpoint."""

    # Prepare mock tool objects with async to_mcp_tool
    class DummyMcpTool:
        def model_dump(self, mode=None):
            if mode == "json":
                return self.data

    class DummyTool:
        def __init__(self, data):
            self._data = data

        def to_mcp_tool(self):
            mcp = DummyMcpTool()
            mcp.data = self._data
            return mcp

    tool1 = DummyTool({"name": "Tool 1", "description": "A test tool"})
    tool2 = DummyTool({"name": "Tool 2", "description": "Another test tool"})
    mock_get_tools.return_value = {"tool1": tool1, "tool2": tool2}

    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/tools")

    assert response.status_code == 200
    assert response.json() == {
        "tools": [
            {"name": "Tool 1", "description": "A test tool"},
            {"name": "Tool 2", "description": "Another test tool"},
        ]
    }
    mock_get_tools.assert_awaited_once()


@patch("app.main.asyncio.run")
@patch("app.main.bootstrap", new_callable=AsyncMock)
def test_main_entrypoint(mock_bootstrap, mock_run):
    """Test that __main__ section runs bootstrap with asyncio.run."""
    import importlib.util
    import pathlib
    import sys

    # Remove the module from sys.modules to force re-execution
    sys.modules.pop("app.main", None)

    # Locate the main file
    main_path = pathlib.Path("app/main.py").resolve()
    spec = importlib.util.spec_from_file_location("__main__", main_path)
    module = importlib.util.module_from_spec(spec)

    # Execute it as if run with `python -m app.main`
    spec.loader.exec_module(module)

    # Verify that asyncio.run was called
    mock_run.assert_called_once()

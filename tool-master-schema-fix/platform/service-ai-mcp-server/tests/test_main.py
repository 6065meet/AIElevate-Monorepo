"""Test cases for the main application module."""

from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient
from prometheus_client import generate_latest
from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.routing import Route

from app.main import (
    PrometheusMiddleware,
    health_check,
    list_tools_route,
    metrics_endpoint,
    refresh_tools,
)

# ---------------------------------------------------------------------------
# Minimal Starlette app with PrometheusMiddleware for middleware unit tests.
# We test the middleware class directly rather than through the FastAPI `app`
# because FastMCP's streamable-http transport runs its own internal ASGI app,
# completely bypassing any middleware registered on the FastAPI app.
# ---------------------------------------------------------------------------


def _make_middleware_test_app():
    """Build a minimal Starlette app that has PrometheusMiddleware applied."""
    from starlette.applications import Starlette as _Starlette
    from starlette.responses import JSONResponse as _JSONResponse
    from starlette.responses import Response as _Response
    from starlette.routing import Route as _Route

    def _ping(request):
        return _JSONResponse({"ping": "pong"})

    def _crash(request):
        return _Response(status_code=500)

    def _items(request):
        return _JSONResponse({"item_id": request.path_params["item_id"]})

    inner = _Starlette(
        routes=[
            _Route("/test-ping", _ping),
            _Route("/test-crash", _crash),
            _Route("/test-items/{item_id}", _items),
        ]
    )
    inner.add_middleware(PrometheusMiddleware)
    return inner


_middleware_test_app = _make_middleware_test_app()
_middleware_client = TestClient(_middleware_test_app, raise_server_exceptions=False)


@pytest.fixture
def test_app():
    """Create a Starlette app that includes only the MCP custom routes for testing."""
    return Starlette(
        routes=[
            Route("/health", health_check, methods=["GET"]),
            Route("/refresh-tools", refresh_tools, methods=["POST"]),
            Route("/tools", list_tools_route, methods=["GET"]),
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
    """Bootstrap registers tools and passes HTTP middleware to FastMCP."""
    from app.main import bootstrap

    await bootstrap()
    mock_register.assert_awaited_once()
    mock_run_async.assert_awaited_once()
    _, kwargs = mock_run_async.await_args
    assert kwargs["transport"] == "streamable-http"
    assert kwargs["host"] == "0.0.0.0"
    assert kwargs["port"] == 8000
    assert len(kwargs["middleware"]) == 1
    middleware = kwargs["middleware"][0]
    assert isinstance(middleware, Middleware)
    assert middleware.cls is PrometheusMiddleware


@pytest.mark.asyncio
@patch("app.main.server.list_tools", new_callable=AsyncMock)
@patch("app.main.registrar.register_all_tools", new_callable=AsyncMock)
async def test_list_tools(mock_register, mock_list_tools, test_app):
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
    mock_list_tools.return_value = [tool1, tool2]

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
    mock_list_tools.assert_awaited_once()


# ---------------------------------------------------------------------------
# Middleware tests – validate the Starlette HTTP middleware class directly.
# FastMCP's streamable-http transport builds its own Starlette app, and
# bootstrap passes PrometheusMiddleware into that app via run_async(...,
# middleware=[Middleware(PrometheusMiddleware)]).
# ---------------------------------------------------------------------------


def test_middleware_records_2xx_metrics():
    """Middleware records metrics and logs at INFO for 2xx responses."""
    _middleware_client.get("/test-ping")
    data = generate_latest().decode()
    assert "http_requests_total" in data
    assert 'status="200"' in data


def test_middleware_records_4xx_metrics():
    """Middleware records metrics and logs at WARNING for 4xx responses."""
    _middleware_client.get("/route-does-not-exist")
    data = generate_latest().decode()
    assert 'status="404"' in data


def test_middleware_records_5xx_metrics():
    """Middleware records metrics and logs at ERROR for 5xx responses."""
    _middleware_client.get("/test-crash")
    data = generate_latest().decode()
    assert 'status="500"' in data


def test_middleware_records_path_as_endpoint():
    """Middleware uses the raw path as the endpoint label.

    MCP server routes have no dynamic segments (/health, /tools, /mcp, etc.)
    so route-template normalization is not needed; cardinality is naturally
    bounded by the small number of distinct paths.
    """
    _middleware_client.get("/test-ping")
    data = generate_latest().decode()
    assert 'endpoint="/test-ping"' in data


def test_middleware_excludes_infra_paths():
    """Middleware does not record metrics for excluded infra/management paths."""
    from prometheus_client import REGISTRY

    # Snapshot the counter value before the call
    def _count_for(path: str) -> float:
        for metric in REGISTRY.collect():
            if metric.name == "http_requests_total":
                for sample in metric.samples:
                    if sample.labels.get("endpoint") == path:
                        return sample.value
        return 0.0

    # Add a /health route to the middleware test app for this check
    from starlette.applications import Starlette as _S
    from starlette.responses import JSONResponse as _J
    from starlette.routing import Route as _R

    def _health(request):
        return _J({"status": "ok"})

    excl_app = _S(routes=[_R("/health", _health)])
    excl_app.add_middleware(PrometheusMiddleware)
    excl_client = TestClient(excl_app, raise_server_exceptions=False)

    before = _count_for("/health")
    excl_client.get("/health")
    after = _count_for("/health")

    assert after == before, "Excluded path /health should not increment the counter"


@pytest.mark.asyncio
async def test_metrics_endpoint():
    """Test the /metrics custom route returns Prometheus metrics data."""
    test_app = Starlette(routes=[Route("/metrics", metrics_endpoint, methods=["GET"])])
    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/metrics")

    assert response.status_code == 200
    assert "http_requests_total" in response.text


@patch("app.main.asyncio.run")
@patch("app.main.bootstrap")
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

    # Create a side effect to properly close the real coroutine and avoid RuntimeWarning
    def mock_run_side_effect(coro, *args, **kwargs):
        coro.close()
    
    mock_run.side_effect = mock_run_side_effect

    # Execute it as if run with `python -m app.main`
    spec.loader.exec_module(module)

    # Verify that asyncio.run was called
    mock_run.assert_called_once()

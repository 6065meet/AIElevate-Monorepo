"""Async FastMCP server entrypoint with dynamic tool registration and custom routes."""

import asyncio
import os
import time

# Must be set before prometheus_client is imported — the library reads this env
# var once at module load time into a module-level `_use_created` bool.  Any
# import of prometheus_client that happens first (including transitive ones)
# will bake in the wrong value and _created series will be emitted regardless.
os.environ.setdefault("PROMETHEUS_DISABLE_CREATED_SERIES", "true")

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastmcp import FastMCP
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_logging.logging_config import (
    configure_fastapi_json_logging,
    setup_logging,
)
from library_ai_tracing import setup_tracing
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from starlette.middleware import Middleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core.metrics import REQUEST_COUNT
from app.mcp.registrar import DynamicToolRegistrar
from app.services.tools import ToolsServiceClient

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging()

logger = setup_logging()
logger.info("Starting Service AI MCP server...")

# Create FastAPI application first
app = FastAPI(
    title="Service AI MCP Server",
    description="This server provides MCP services.",
    version="1.0.0",
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Setup tracing using library_ai_tracing
setup_tracing(app)


class PrometheusMiddleware(BaseHTTPMiddleware):
    """Starlette middleware that records HTTP request metrics for the MCP server.

    Applied to the FastMCP server's ASGI layer via server.add_middleware() so
    it intercepts all traffic — both MCP protocol requests (streamable-http)
    and custom routes (/health, /tools, /metrics, /refresh-tools).

    The FastAPI app middleware was the wrong instrumentation point: FastMCP
    runs its own internal Starlette ASGI app for streamable-http transport,
    completely bypassing any middleware registered on the FastAPI app.
    """

    async def dispatch(self, request, call_next):
        """Record request count and log completion for every HTTP request."""
        method = request.method
        path = request.url.path

        # Exclude infra and internal management paths from metrics/logging.
        if path in {"/health", "/metrics", "/tools", "/refresh-tools"}:
            return await call_next(request)

        start_time = time.time()
        status_code = 500

        try:
            response = await call_next(request)
            status_code = response.status_code
        except Exception as exc:
            logger.error(f"Request failed: {method} {path} - {exc!r}")
            raise
        finally:
            duration = time.time() - start_time
            REQUEST_COUNT.labels(method=method, endpoint=path, status=status_code).inc()
            msg = f"Completed: {method} {path} {status_code} ({duration:.2f}s)"
            if status_code >= 500:
                logger.error(msg)
            elif status_code >= 400:
                logger.warning(msg)
            else:
                logger.info(msg)

        return response


# Create FastMCP instance from FastAPI app
server = FastMCP.from_fastapi(
    app=app,
    name="Service AI MCP",
    instructions="This server provides data analytic tools.",
    on_duplicate_tools="replace",
)

logger.info("Connecting to tools service...")
tools_client = ToolsServiceClient()
connection_client = ConnectionsServiceClient()
registrar = DynamicToolRegistrar(tools_client, connection_client, server)


@server.custom_route("/metrics", methods=["GET"])
async def metrics_endpoint(request: Request):
    """Prometheus metrics endpoint."""
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


@server.custom_route("/health", methods=["GET"])
async def health_check(request: Request):
    """Health check endpoint to verify server status."""
    return JSONResponse({"status": "ok"})


@server.custom_route("/refresh-tools", methods=["POST"])
async def refresh_tools(request: Request):
    """Manually refresh tool registrations from the tools service."""
    await registrar.register_all_tools()
    return JSONResponse({"status": "refreshed"})


@server.custom_route("/tools", methods=["GET"])
async def list_tools(request: Request):
    """List all registered tools."""
    tools = await server.get_tools()
    print(tools)
    return JSONResponse(
        {
            "tools": [
                tool.to_mcp_tool().model_dump(mode="json") for tool in tools.values()
            ]
        }
    )


async def bootstrap():
    """Register tools on startup and run the MCP server."""
    await registrar.register_all_tools()
    await server.run_async(
        transport="streamable-http",
        host="0.0.0.0",
        port=8000,
        # FastMCP expects Starlette Middleware objects here. Using
        # server.add_middleware(...) registers FastMCP tool/request middleware,
        # which is a different interface and breaks tool execution.
        middleware=[Middleware(PrometheusMiddleware)],
    )


if __name__ == "__main__":
    asyncio.run(bootstrap())
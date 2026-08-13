"""Async FastMCP server entrypoint with dynamic tool registration and custom routes."""

import asyncio
import time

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
from prometheus_client import (
    CONTENT_TYPE_LATEST,
    CollectorRegistry,
    Counter,
    Histogram,
    generate_latest,
)
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.mcp.registrar import DynamicToolRegistrar
from app.services.tools import ToolsServiceClient

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging()

logger = setup_logging()
logger.info("Starting Service AI MCP server...")

# Create a separate Prometheus registry to avoid duplicate registration
custom_registry = CollectorRegistry()

# Define Prometheus metrics using the custom registry
REQUEST_COUNT = Counter(
    "http_requests_total",
    "Total number of requests",
    ["method", "endpoint", "status"],
    registry=custom_registry,
)

REQUEST_LATENCY = Histogram(
    "http_request_duration_seconds",
    "Request processing time",
    ["method", "endpoint"],
    buckets=[0.25, 0.5, 0.75, 1.0, 2.5, 5.0],
    registry=custom_registry,
)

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


@app.middleware("http")
async def log_and_metrics_middleware(request, call_next):
    """Track request metrics and log activity."""
    method = request.method
    raw_endpoint = request.url.path

    # Get the route template for metrics (generic endpoint without dynamic params)
    normalized_endpoint = raw_endpoint
    for route in request.app.routes:
        if hasattr(route, "path_regex") and route.path_regex.match(raw_endpoint):
            if hasattr(route, "path") and "{" in route.path:
                normalized_endpoint = route.path
                break
        elif hasattr(route, "path") and route.path == raw_endpoint:
            normalized_endpoint = route.path
            break

    start_time = time.time()
    status_code = 500  # Default to server error

    try:
        response = await call_next(request)
        status_code = response.status_code
    except Exception as e:
        logger.error(f"Request failed: {method} {raw_endpoint} - {str(e)}")
        raise
    finally:
        duration = time.time() - start_time
        REQUEST_LATENCY.labels(
            method=method, endpoint=normalized_endpoint
        ).observe(duration)
        REQUEST_COUNT.labels(
            method=method, endpoint=normalized_endpoint, status=status_code
        ).inc()

        log_message = (
            f"Completed: {method} {raw_endpoint} {status_code} ({duration:.2f}s)"
        )
        if status_code >= 500:
            logger.error(log_message)
        elif status_code >= 400:
            logger.warning(log_message)
        else:
            logger.info(log_message)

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
    return Response(generate_latest(custom_registry), media_type=CONTENT_TYPE_LATEST)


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
    )


if __name__ == "__main__":
    asyncio.run(bootstrap())

"""Async FastMCP server entrypoint with dynamic tool registration and custom routes."""

import asyncio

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
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.core.config import settings
from app.mcp.registrar import DynamicToolRegistrar
from app.services.tools import ToolsServiceClient

# Configure FastAPI/Uvicorn JSON logging BEFORE setting up application logging
configure_fastapi_json_logging("service-ai-mcp-server")

logger = setup_logging("service-ai-mcp-server")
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

# Create FastMCP instance from FastAPI app
server = FastMCP.from_fastapi(
    app=app,
    name="Service AI MCP",
    instructions="This server provides data analytic tools.",
    on_duplicate_tools="replace",
)

logger.info("Connecting to tools service...")
tools_client = ToolsServiceClient()
connection_client = ConnectionsServiceClient(
    base_url=settings.CONNECTIONS_SERVICE_URL,
    service_name="service-ai-mcp-server"
)
registrar = DynamicToolRegistrar(tools_client, connection_client, server)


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
"""Dynamic Tool Registrar for FastMCP Server."""

import asyncio
import functools
import random
from collections.abc import Callable

from fastmcp import FastMCP
from fastmcp.tools.tool import FunctionTool
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_logging.logging_config import setup_logging

from app.core.metrics import MCP_TOOL_CALLS_TOTAL
from app.mcp import local_tools
from app.mcp.tool_builders.api import ApiToolBuilder
from app.mcp.tool_builders.base import ParamModelBuilder
from app.mcp.tool_builders.no_sql import NoSQLToolBuilder
from app.mcp.tool_builders.sql import SQLToolBuilder
from app.providers.base import BaseConnectionProvider
from app.providers.utils import get_data_connector


class DynamicToolRegistrar:
    """Registers both remote and database-backed tools into the FastMCP server."""

    def __init__(
        self,
        tools_service_client,
        connection_service_client: ConnectionsServiceClient,
        server: FastMCP,
        db_helper_dispatch: Callable[
            [str], type[BaseConnectionProvider]
        ] = get_data_connector,
    ):
        """Initialize the registrar with service clients and the FastMCP server."""
        self.client = tools_service_client
        self.connection_service = connection_service_client
        self.server = server
        self.db_helper_dispatch = db_helper_dispatch
        self.logger = setup_logging()

        # Shared builder for parameter models
        self.param_model_builder = ParamModelBuilder()

        # Tool builders for different tool types

        self.builders = {
            "api": ApiToolBuilder(),
            "database": SQLToolBuilder(
                db_helper_dispatch=self.db_helper_dispatch,
                param_model_builder=self.param_model_builder,
                logger=self.logger,
            ),
            "document": NoSQLToolBuilder(  # NEW
                db_helper_dispatch=self.db_helper_dispatch,
                param_model_builder=self.param_model_builder,
                logger=self.logger,
            ),
        }

    @staticmethod
    def _wrap_with_metrics(tool_fn, tool_name: str):
        """Wrap a tool function to record invocation counts via Prometheus.

        Increments mcp_tool_calls_total with status='success' on a clean return
        and status='error' when an exception propagates.  Uses functools.wraps
        so that FastMCP sees the original function name and docstring.
        """

        @functools.wraps(tool_fn)
        async def instrumented(**kwargs):
            try:
                result = await tool_fn(**kwargs)
                MCP_TOOL_CALLS_TOTAL.labels(tool_name=tool_name, status="success").inc()
                return result
            except Exception:
                MCP_TOOL_CALLS_TOTAL.labels(tool_name=tool_name, status="error").inc()
                raise

        return instrumented

    async def register_all_tools(self):
        """Register all tools from the tools service and local definitions."""
        existing_tools = await self.server.get_tools()
        [self.server.remove_tool(tool_name) for tool_name in existing_tools]

        self.logger.info("Removing all existing tools...")
        self.logger.info("Registering local tools...")
        self.register_local_tools()

        self.logger.info("Fetching tool definitions from the tools service...")
        tool_data = await self.client.export_tools()
        tools = tool_data.get("tools", [])
        self.logger.info(f"Found {len(tools)} remote tool definitions.")
        await asyncio.gather(*(self._register_remote_tool(tool) for tool in tools))

    def register_local_tools(self):
        """Register local tools into the FastMCP server."""
        local_tools.register_local_tools(self.server)

    async def _register_remote_tool(self, tool_def: dict):
        """Resolve tool connection and register it using the appropriate builder."""
        tool_type = tool_def["type"]
        builder = self.builders.get(tool_type)

        if not builder:
            self.logger.error(f"Unsupported tool type: {tool_type}. Skipping.")
            return  # Gracefully exit

        connection = await self._resolve_connection(tool_def)
        if not connection:
            return

        connection["config"]["type"] = connection.get("type", "")
        config = connection.get("config", {})
        try:
            tool_params = tool_def["params"]
        except KeyError:
            self.logger.error(
                f"[{tool_def.get('name', '<unnamed>')}]\
                Missing 'params'. Skipping."
            )
            return

        try:
            tool_fn, param_model = builder.build_fn_and_model(
                tool_def, config, tool_params
            )
            tool_fn = self._wrap_with_metrics(tool_fn, tool_def["name"])
            tool = FunctionTool(
                fn=tool_fn,
                name=tool_def["name"],
                description=tool_def["description"],
                parameters=param_model.model_json_schema(),
                enabled=True,
            )
            self.server.add_tool(tool)
            self.logger.info(f"Registered {tool_type} tool: {tool_def['name']}")
        except Exception as ex:
            self.logger.error(f"Failed to register tool {tool_def['name']}: {ex}")

    async def _resolve_connection(
        self, tool_def: dict, max_retries: int = 3
    ) -> dict | None:
        """Fetch connection info from the connection service with retry logic."""
        try:
            connection_id = tool_def["connection_id"]
        except KeyError:
            self.logger.error(
                f"[{tool_def.get('name', '<unnamed>')}]\
                    Missing 'connection_id'. Skipping."
            )
            return None

        for attempt in range(1, max_retries + 1):
            try:
                return await self.connection_service.get_connection(connection_id)
            except Exception as ex:
                self.logger.warning(
                    f"[{tool_def.get('name', '<unnamed>')}] Attempt {attempt}\
                        failed to fetch connection {connection_id}: {ex}"
                )
                if attempt < max_retries:
                    await asyncio.sleep(2**attempt + random.uniform(0, 1))
        self.logger.error(
            f"[{tool_def.get('name', '<unnamed>')}] Failed to resolve connection after\
                {max_retries} attempts. Skipping tool."
        )
        return None
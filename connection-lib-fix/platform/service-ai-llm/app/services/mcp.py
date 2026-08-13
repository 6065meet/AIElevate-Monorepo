"""Service layer for interacting with MCP tools and formatting tool responses."""

import asyncio
import json
import logging
from typing import Any

from fastmcp import Client

from app.core.config import settings

logger = logging.getLogger("service-ai-llm")


class MCPServiceClient:
    """Service layer for interacting with MCP tools and formatting tool responses."""

    def __init__(self, mcp_url: str = settings.MCP_URL):
        """Initialize MCPServiceClient with MCP URL."""
        self.mcp_url = mcp_url

    def tool_call_to_dict(self, tc: Any) -> dict[str, Any]:
        """Convert a tool call object or dict to standardized dict format."""
        if isinstance(tc, dict):
            return tc
        return {
            "id": tc.id,
            "type": getattr(tc, "type", "function"),
            "function": {
                "name": tc.function.name,
                "arguments": tc.function.arguments,
            },
        }

    async def execute_tool_call(self, tool_call: dict[str, Any]) -> dict[str, Any]:
        """Execute a tool call via MCP and return formatted response."""
        func_name = tool_call["function"]["name"]
        arguments_str = tool_call["function"]["arguments"]

        try:
            arguments = json.loads(arguments_str)
        except json.JSONDecodeError as e:
            logger.error(f"Invalid arguments JSON: {arguments_str}")
            return {
                "role": "tool",
                "content": f"ERROR: Invalid arguments JSON: {str(e)}",
                "tool_call_id": tool_call["id"],
                "name": func_name,
            }

        try:
            logger.info(f"Calling MCP tool: {func_name} with args: {arguments}")
            async with Client(self.mcp_url) as client:
                result = await client.call_tool(func_name, arguments)

            content = self._format_result_content(result)
            return {
                "role": "tool",
                "content": content.strip(),
                "tool_call_id": tool_call["id"],
                "name": func_name,
            }

        except Exception as e:
            logger.exception(f"Tool call failed: {func_name}")
            return {
                "role": "tool",
                "content": f"ERROR: {str(e)}",
                "tool_call_id": tool_call["id"],
                "name": func_name,
            }

    async def execute_all_tool_calls(
        self, tool_calls: list[dict[str, Any]]
    ) -> list[dict[str, Any]]:
        """Execute a list of tool calls in parallel."""
        return await asyncio.gather(
            *(self.execute_tool_call(self.tool_call_to_dict(tc)) for tc in tool_calls)
        )

    def create_assistant_message(self, content: str, tool_calls: list[Any]) -> dict:
        """Create a properly formatted assistant message with tool calls."""
        return {
            "role": "assistant",
            "content": content,
            "tool_calls": [self.tool_call_to_dict(tc) for tc in tool_calls],
        }

    async def prepare_mcp_tools(self) -> list[dict]:
        """Fetch all available tools from MCP and format them for OpenAI API."""
        try:
            async with Client(self.mcp_url) as client:
                tools = await client.list_tools()
                logger.info(f"Retrieved {len(tools)} tools from MCP")

            return [
                {
                    "type": "function",
                    "function": {
                        "name": tool.name,
                        "description": tool.description or "No description",
                        "parameters": tool.inputSchema,
                    },
                }
                for tool in tools
            ]
        except Exception as e:
            logger.error(f"Failed to load tools from MCP: {str(e)}")
            raise RuntimeError(f"Tool preparation error: {str(e)}") from e

    def _format_result_content(self, result: Any) -> str:
        """Convert various response types into a usable string for LLM."""
        if isinstance(result, list):
            return " ".join(item.text for item in result if hasattr(item, "text"))
        elif isinstance(result, dict):
            return str(result.get("result", result.get("error", result)))
        elif hasattr(result, "text"):
            return result.text
        return str(result)

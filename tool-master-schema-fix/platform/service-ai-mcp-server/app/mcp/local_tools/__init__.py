"""Local tools package entrypoint.

DynamicToolRegistrar relies on:

    from app.mcp import local_tools
    local_tools.register_local_tools(server)

This module preserves that API while delegating to per-domain modules.
"""

from fastmcp import FastMCP

from .base import BaseLocalToolSet
from .database import DatabaseTools
from .filesystem import FilesystemTools
from .math import MathTools
from .pdf import PdfTools
from .policy import PolicySelectionTools


def register_local_tools(mcp: FastMCP) -> None:
    """Register all local tool sets into the FastMCP server."""
    tool_sets: list[BaseLocalToolSet] = [
        MathTools(mcp),
        DatabaseTools(mcp),
        PdfTools(mcp),
        PolicySelectionTools(mcp),
        FilesystemTools(mcp),
    ]

    for tool_set in tool_sets:
        tool_set.register()

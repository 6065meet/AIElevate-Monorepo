"""Base classes and utilities for local FastMCP tools."""

from __future__ import annotations

import logging
from typing import Any

from fastmcp import FastMCP


class BaseLocalToolSet:
    """Base helper for grouping related MCP tools.

    Subclasses receive:
      - self.mcp: FastMCP instance for registering tools
      - self.logger: namespaced logger
    """

    def __init__(self, mcp: FastMCP):
        """Initialize the tool set with the FastMCP server."""
        self.mcp = mcp
        self.logger = logging.getLogger(self.__class__.__name__)

    def register(self) -> None:
        """Register this tool set's tools into the FastMCP server.

        Subclasses must implement.
        """
        raise NotImplementedError


class JsonToolMixin:
    """Common helpers for tools that return JSON-like responses."""

    def _success(self, payload: dict[str, Any]) -> dict[str, Any]:
        return {"success": True, **payload}

    def _failure(self, resource_uri: str | None, exc: Exception) -> dict[str, Any]:
        # resource_uri may not always be relevant; keep it optional.
        self.logger.error(
            "Tool error%s: %s", f" for {resource_uri}" if resource_uri else "", exc
        )
        return {
            "success": False,
            "error": str(exc),
            "resource_uri": resource_uri,
        }

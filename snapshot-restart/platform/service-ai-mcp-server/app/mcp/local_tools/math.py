"""Math and string utilities as local FastMCP tools."""

from __future__ import annotations

from .base import BaseLocalToolSet


class MathTools(BaseLocalToolSet):
    """Basic math/string tools."""

    def register(self) -> None:
        """Register math and string tools into the FastMCP server."""
        mcp = self.mcp

        @mcp.tool(name="multiply")
        def multiply(a: int, b: int) -> int:
            """Multiply two integers."""
            return a * b

        @mcp.tool(name="add")
        def add(a: int, b: int) -> int:
            """Add two integers."""
            return a + b

        @mcp.tool(name="subtract")
        def subtract(a: int, b: int) -> int:
            """Subtract two integers."""
            return a - b

        @mcp.tool(name="divide")
        def divide(a: int, b: int) -> float:
            """Divide two integers."""
            if b == 0:
                raise ValueError("Cannot divide by zero.")
            return a / b

        @mcp.tool(name="string_length")
        def string_length(text: str) -> int:
            """Calculate the length of a given string."""
            return len(text)

        @mcp.tool(name="string_reverser")
        def reverse_string(text: str) -> str:
            """Reverse a given string."""
            return text[::-1]

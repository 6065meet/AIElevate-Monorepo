"""Base class for async database helpers."""

from abc import ABC, abstractmethod
from typing import Any

from library_ai_logging.logging_config import setup_logging


class BaseConnectionProvider(ABC):
    """Base interface for all async database helpers."""

    def __init__(self, config: dict):
        """Initialize the database helper with configuration."""
        self.config = config
        self.logger = setup_logging("service-ai-mcp-server")

    @abstractmethod
    async def __aenter__(self) -> "BaseConnectionProvider":
        """Establish a database connection."""
        ...

    @abstractmethod
    async def __aexit__(self, exc_type, exc_val, exc_tb) -> None:
        """Close the database connection."""
        ...

    @abstractmethod
    async def query(
        self,
        from_table: str,
        select: list[str],
        where: dict = None,
        limit: int = None,
        **kwargs
    ) -> Any:
        """Perform a query and return results."""
        ...

"""Shared DataServiceClient singleton for the service process lifecycle.

Follows the same pattern as redis_runtime: one instance per process,
initialized in the FastAPI lifespan, closed on shutdown.  All callers
share the underlying httpx connection pool instead of opening a fresh
TCP/TLS connection on every request.
"""

from __future__ import annotations

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging
from library_ai_relational_data_client import RelationalDataServiceClient

from app.core.config import settings

logger = setup_logging()

_client: DataServiceClient | None = None
_relational_client: RelationalDataServiceClient | None = None


async def init_data_client() -> None:
    """Initialize the shared DataServiceClient once per process."""
    global _client
    if _client is not None:
        return
    _client = DataServiceClient()
    logger.info("DataServiceClient singleton initialized")


async def close_data_client() -> None:
    """Close the shared DataServiceClient on process shutdown."""
    global _client
    if _client is None:
        return
    await _client.close()
    _client = None
    logger.info("DataServiceClient singleton closed")


def get_data_client_instance() -> DataServiceClient:
    """Return the initialized DataServiceClient singleton.

    Raises:
        RuntimeError: If called before init_data_client().

    """
    if _client is None:
        raise RuntimeError(
            "DataServiceClient not initialized — call init_data_client() at startup"
        )
    return _client


async def init_relational_data_client() -> None:
    """Initialize the shared RelationalDataServiceClient once per process."""
    global _relational_client
    if _relational_client is not None:
        return
    _relational_client = RelationalDataServiceClient(
        base_url=settings.RELATIONAL_DATA_SERVICE_URL
    )
    logger.info("RelationalDataServiceClient singleton initialized")


async def close_relational_data_client() -> None:
    """Close the shared RelationalDataServiceClient on process shutdown."""
    global _relational_client
    if _relational_client is None:
        return
    await _relational_client.close()
    _relational_client = None
    logger.info("RelationalDataServiceClient singleton closed")


def get_relational_data_client_instance() -> RelationalDataServiceClient:
    """Return the initialized RelationalDataServiceClient singleton."""
    if _relational_client is None:
        raise RuntimeError(
            "RelationalDataServiceClient not initialized - call "
            "init_relational_data_client() at startup"
        )
    return _relational_client

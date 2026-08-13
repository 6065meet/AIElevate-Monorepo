"""Shared DataServiceClient singleton for the service process lifecycle.

Executor now owns the read-only execution inspection endpoints, so the FastAPI
service needs a process-level data client even when queue-service mode is off.
This mirrors the workflow service pattern: initialize once at startup, reuse
the underlying httpx pool across requests, and close it once on shutdown.
"""

from __future__ import annotations

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

logger = setup_logging(__name__)

_client: DataServiceClient | None = None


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
    """Return the initialized DataServiceClient singleton."""
    if _client is None:
        raise RuntimeError(
            "DataServiceClient not initialized — call init_data_client() at startup"
        )
    return _client

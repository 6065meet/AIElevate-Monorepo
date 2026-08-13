"""Dependencies for FastAPI endpoints."""

from collections.abc import AsyncGenerator

from fastapi import HTTPException, status
from library_ai_data_client.data_service_client import (
    DataServiceClient,
    DataServiceUnavailable,
)
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import RedisManager

from app.runtime.data_client_runtime import (
    get_data_client_instance,
    get_relational_data_client_instance,
)
from app.runtime.redis_runtime import get_redis_manager
from app.services.feature_flag_service import use_relational_db

logger = setup_logging()


def get_redis_client() -> RedisManager:
    """Dependency to provide Redis client to endpoints.

    Returns:
        RedisClient: The global Redis client instance

    Raises:
        HTTPException: If Redis client is not initialized

    """
    try:
        return get_redis_manager()
    except RuntimeError as err:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Redis client is not available",
        ) from err


async def get_data_client() -> AsyncGenerator[DataServiceClient, None]:
    """Dependency to provide the shared DataServiceClient.

    Yields the process-level singleton — no new connection is opened per
    request and no close is issued (the lifespan handler owns the lifecycle).
    """
    yield get_data_client_instance()


async def require_data_service_ready() -> None:
    """Guard dependency — raises HTTP 503 if the data service is not fully ready.

    Uses the process-level DataServiceClient singleton so the underlying
    connection pool is reused across requests (no TCP/TLS overhead per call).
    The GET request is made on every invocation so that a data-service restart
    is detected immediately.
    """
    if await use_relational_db():
        try:
            setup_status = await get_relational_data_client_instance().get_status()
        except Exception as err:
            logger.warning(
                "Relational data service is unreachable - rejecting request with 503"
            )
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Relational data service is unreachable",
            ) from err

        bootstrap = setup_status.get("bootstrap", {})
        database = setup_status.get("database", {})
        is_ready = bool(database.get("connected")) and bool(bootstrap.get("completed"))
        if not is_ready:
            detail = (
                "Relational data service bootstrap not complete "
                f"(status={bootstrap.get('status')})"
            )
            logger.warning(
                "Relational data service not ready - rejecting request with 503: %s",
                detail,
            )
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=detail,
            )
        return

    try:
        setup_status = await get_data_client_instance().get_setup_status()
    except DataServiceUnavailable as err:
        logger.warning("Data service is unreachable — rejecting request with 503")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Data service is unreachable",
        ) from err

    elastic_connected: bool = bool(setup_status.get("elastic_connected", False))
    bootstrap_status: str | None = setup_status.get("bootstrap_status")
    is_ready = elastic_connected and bootstrap_status == "complete"

    if not is_ready:
        if not elastic_connected:
            detail = "Data service Elasticsearch is not connected"
        else:
            detail = f"Data service bootstrap not complete (status={bootstrap_status})"
        logger.warning(
            "Data service not ready — rejecting request with 503: %s", detail
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=detail,
        )

"""Dependencies for FastAPI endpoints."""

from collections.abc import AsyncGenerator

from fastapi import HTTPException, status
from library_ai_data_client.data_service_client import (
    DataServiceClient,
    DataServiceUnavailable,
)
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import RedisManager

from app.core.container import get_container
from app.managers.execution_manager import ExecutionManager
from app.services.backend import use_relational_db

logger = setup_logging(__name__)


def get_redis_client() -> RedisManager:
    """Dependency to provide the initialized Redis manager."""
    try:
        container = get_container()
        if container.redis_manager is None:
            raise RuntimeError
        return container.redis_manager
    except RuntimeError as err:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Redis client is not available",
        ) from err


async def get_data_client() -> AsyncGenerator[DataServiceClient, None]:
    """Dependency to provide the configured shared DataServiceClient."""
    yield get_container().data_client


def get_execution_manager() -> ExecutionManager:
    """Dependency to provide the configured shared ExecutionManager."""
    return get_container().execution_manager


async def require_data_service_ready() -> None:
    """Reject requests while the data service is unavailable or bootstrapping."""
    container = get_container()
    if await use_relational_db():
        try:
            status_payload = await container.relational_data_client.get_status()
        except Exception as err:
            logger.warning(
                "Relational data service is unreachable — rejecting request with 503"
            )
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Relational data service is unreachable",
            ) from err

        if status_payload.get("status") == "ready":
            return
        bootstrap = status_payload.get("bootstrap") or {}
        detail = (
            "Relational data service bootstrap not complete "
            f"(status={bootstrap.get('status')})"
        )
        logger.warning(
            "Relational data service not ready — rejecting request with 503: %s",
            detail,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=detail,
        )

    try:
        setup_status = await container.data_client.get_setup_status()
    except DataServiceUnavailable as err:
        logger.warning("Data service is unreachable — rejecting request with 503")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Data service is unreachable",
        ) from err

    elastic_connected: bool = bool(setup_status.get("elastic_connected", False))
    bootstrap_status: str | None = setup_status.get("bootstrap_status")
    is_ready = elastic_connected and bootstrap_status == "complete"

    if is_ready:
        return

    if not elastic_connected:
        detail = "Data service Elasticsearch is not connected"
    else:
        detail = f"Data service bootstrap not complete (status={bootstrap_status})"

    logger.warning("Data service not ready — rejecting request with 503: %s", detail)
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=detail,
    )

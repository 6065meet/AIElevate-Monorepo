"""Dependencies for FastAPI endpoints."""

from collections.abc import AsyncGenerator

from fastapi import HTTPException, status
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_redis_client import RedisManager

from app.runtime.redis_runtime import get_redis_manager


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
    """Dependency to provide a DataServiceClient per request.

    Yields:
        DataServiceClient: A new client instance, closed after the request.

    """
    client = DataServiceClient()
    try:
        yield client
    finally:
        await client.close()

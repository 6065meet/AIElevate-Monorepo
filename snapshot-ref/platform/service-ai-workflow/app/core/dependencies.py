"""Dependencies for FastAPI endpoints."""

from fastapi import HTTPException, status
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_redis_client import RedisManager

# Will be set by main.py at startup
_redis_client: RedisManager | None = None
_data_client: DataServiceClient | None = None


def set_redis_client(client: RedisManager | None) -> None:
    """Set the global Redis client instance.

    Args:
        client: Redis client instance or None

    """
    global _redis_client
    _redis_client = client


def set_data_client(client: DataServiceClient | None) -> None:
    """Set the global Data service client instance.

    Args:
        client: Data service client instance or None

    """
    global _data_client
    _data_client = client


def get_redis_client() -> RedisManager:
    """Dependency to provide Redis client to endpoints.

    Returns:
        RedisClient: The global Redis client instance

    Raises:
        HTTPException: If Redis client is not initialized

    """
    if _redis_client is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Redis client is not available",
        )
    return _redis_client


def get_data_client() -> DataServiceClient:
    """Dependency to provide Data service client to endpoints.

    Returns:
        DataServiceClient: The global Data service client instance

    Raises:
        HTTPException: If Data client is not initialized

    """
    if _data_client is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Data service client is not available",
        )
    return _data_client

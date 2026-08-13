"""Dependencies for FastAPI endpoints."""

from fastapi import HTTPException, status
from library_ai_redis_client import RedisManager

# Will be set by main.py at startup
_redis_client: RedisManager | None = None


def set_redis_client(client: RedisManager | None) -> None:
    """Set the global Redis client instance.

    Args:
        client: Redis client instance or None

    """
    global _redis_client
    _redis_client = client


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

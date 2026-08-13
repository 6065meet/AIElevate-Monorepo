"""Shared Redis runtime objects for the service process lifecycle."""

from __future__ import annotations

from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client.cache import Cache
from library_ai_redis_client.client import RedisManager
from library_ai_redis_client.keys import KeyBuilder
from library_ai_redis_client.lock import LockManager
from redis.asyncio import Redis

from app.core.config import settings

logger = setup_logging()

_manager: RedisManager | None = None
_cache: Cache | None = None
_locks: LockManager | None = None
_keys: KeyBuilder | None = None


def _key_prefix() -> str:
    env_name = settings.AILEVATE_CUSTOMER_ENVIRONMENT.strip()
    return f"{settings.SERVICE_NAME}:{env_name}" if env_name else settings.SERVICE_NAME


async def init_redis_runtime() -> None:
    """Initialize shared Redis runtime objects once per process."""
    global _manager, _cache, _locks, _keys

    if _manager is not None:
        return

    manager = RedisManager()
    await manager.ping()

    prefix = _key_prefix()
    _manager = manager
    _cache = Cache(manager, key_prefix=prefix)
    _locks = LockManager(manager, key_prefix=prefix)
    _keys = KeyBuilder(prefix=prefix)
    logger.info("Redis runtime initialized with key prefix '%s'", prefix)


async def close_redis_runtime() -> None:
    """Close Redis runtime objects."""
    global _manager, _cache, _locks, _keys

    if _manager is None:
        return

    await _manager.close()
    _manager = None
    _cache = None
    _locks = None
    _keys = None
    logger.info("Redis runtime closed")


def get_redis_manager() -> RedisManager:
    """Return initialized Redis manager."""
    if _manager is None:
        raise RuntimeError("Redis runtime not initialized")
    return _manager


def get_redis_client() -> Redis:
    """Return initialized async Redis client."""
    return get_redis_manager().client


def get_cache() -> Cache:
    """Return initialized shared cache wrapper."""
    if _cache is None:
        raise RuntimeError("Redis runtime not initialized")
    return _cache


def get_lock_manager() -> LockManager:
    """Return initialized shared lock manager."""
    if _locks is None:
        raise RuntimeError("Redis runtime not initialized")
    return _locks


def get_key_builder() -> KeyBuilder:
    """Return initialized shared key builder."""
    if _keys is None:
        raise RuntimeError("Redis runtime not initialized")
    return _keys

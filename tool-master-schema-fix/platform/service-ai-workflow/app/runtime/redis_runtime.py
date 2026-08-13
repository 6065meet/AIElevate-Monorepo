"""Shared Redis runtime objects for the service process lifecycle."""

from __future__ import annotations

from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import (
    Cache,
    KeyBuilder,
    LockManager,
    LockSettings,
    RedisManager,
    RedisSettings,
)
from redis.asyncio import Redis

from app.core.config import settings

logger = setup_logging()

_manager: RedisManager | None = None
_cache: Cache | None = None
_locks: LockManager | None = None
_keys: KeyBuilder | None = None


def _key_prefix() -> str:
    return settings.SERVICE_NAME


async def init_redis_runtime() -> None:
    """Initialize shared Redis runtime objects once per process."""
    global _manager, _cache, _locks, _keys

    if _manager is not None:
        return

    manager = RedisManager(
        settings=RedisSettings(
            REDIS_URL=settings.REDIS_URL,
            REDIS_DB=settings.REDIS_DB,
            REDIS_PASSWORD=settings.REDIS_PASSWORD or settings.REDIS_PASS,
        )
    )
    await manager.ping()

    prefix = _key_prefix()
    _manager = manager
    _cache = Cache(manager, key_prefix=prefix)
    _locks = LockManager(
        manager,
        key_prefix=prefix,
        settings=LockSettings(fail_open=False),
    )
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


def build_key_builder(prefix: str | None = None) -> KeyBuilder:
    """Return a key builder using the standard runtime conventions.

    When the runtime is initialized and the requested prefix matches the service
    prefix, re-use the shared builder. Otherwise return a fresh builder with the
    requested prefix.
    """
    resolved_prefix = prefix or _key_prefix()
    if _keys is not None and resolved_prefix == _key_prefix():
        return _keys
    return KeyBuilder(prefix=resolved_prefix)

"""Tests for workflow Redis runtime lifecycle helpers."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from library_ai_redis_client import LockSettings

from app.runtime import redis_runtime as runtime


@pytest.fixture(autouse=True)
def reset_runtime_state():
    """Reset runtime globals between tests."""
    runtime._manager = None
    runtime._cache = None
    runtime._locks = None
    runtime._keys = None
    yield
    runtime._manager = None
    runtime._cache = None
    runtime._locks = None
    runtime._keys = None


def test_key_prefix_uses_service_name(monkeypatch):
    """Prefix should use service name only."""
    monkeypatch.setattr(runtime.settings, "SERVICE_NAME", "svc")
    monkeypatch.setattr(runtime.settings, "AILEVATE_CUSTOMER_ENVIRONMENT", "dev")
    assert runtime._key_prefix() == "svc"


def test_key_prefix_uses_service_when_env_empty(monkeypatch):
    """Prefix should collapse to service name when env is blank."""
    monkeypatch.setattr(runtime.settings, "SERVICE_NAME", "svc")
    monkeypatch.setattr(runtime.settings, "AILEVATE_CUSTOMER_ENVIRONMENT", "   ")
    assert runtime._key_prefix() == "svc"


@pytest.mark.asyncio
async def test_init_redis_runtime_initializes_singletons(monkeypatch):
    """Initialization should create all singleton runtime objects."""
    manager = AsyncMock()
    manager.ping = AsyncMock()

    redis_manager_ctor = MagicMock(return_value=manager)
    cache_ctor = MagicMock(return_value=object())
    lock_ctor = MagicMock(return_value=object())
    key_builder_ctor = MagicMock(return_value=object())

    monkeypatch.setattr(runtime, "RedisManager", redis_manager_ctor)
    monkeypatch.setattr(runtime, "Cache", cache_ctor)
    monkeypatch.setattr(runtime, "LockManager", lock_ctor)
    monkeypatch.setattr(runtime, "KeyBuilder", key_builder_ctor)
    monkeypatch.setattr(runtime.settings, "SERVICE_NAME", "svc")
    monkeypatch.setattr(runtime.settings, "AILEVATE_CUSTOMER_ENVIRONMENT", "dev")

    await runtime.init_redis_runtime()

    redis_manager_ctor.assert_called_once()
    manager.ping.assert_awaited_once()
    cache_ctor.assert_called_once_with(manager, key_prefix="svc")
    lock_ctor.assert_called_once_with(
        manager,
        key_prefix="svc",
        settings=LockSettings(fail_open=False),
    )
    key_builder_ctor.assert_called_once_with(prefix="svc")
    assert runtime.get_redis_manager() is manager


@pytest.mark.asyncio
async def test_init_redis_runtime_is_idempotent(monkeypatch):
    """Initialization should no-op if manager already exists."""
    manager = AsyncMock()
    runtime._manager = manager
    redis_manager_ctor = MagicMock()
    monkeypatch.setattr(runtime, "RedisManager", redis_manager_ctor)

    await runtime.init_redis_runtime()

    redis_manager_ctor.assert_not_called()


@pytest.mark.asyncio
async def test_close_redis_runtime_noop_when_uninitialized():
    """Close should no-op when runtime is not initialized."""
    await runtime.close_redis_runtime()


@pytest.mark.asyncio
async def test_close_redis_runtime_closes_and_clears():
    """Close should clean up manager and singleton references."""
    manager = AsyncMock()
    runtime._manager = manager
    runtime._cache = object()
    runtime._locks = object()
    runtime._keys = object()

    await runtime.close_redis_runtime()

    manager.close.assert_awaited_once()
    assert runtime._manager is None
    assert runtime._cache is None
    assert runtime._locks is None
    assert runtime._keys is None


def test_getters_raise_when_uninitialized():
    """Getters should fail fast before runtime initialization."""
    with pytest.raises(RuntimeError):
        runtime.get_redis_manager()
    with pytest.raises(RuntimeError):
        runtime.get_cache()
    with pytest.raises(RuntimeError):
        runtime.get_lock_manager()
    with pytest.raises(RuntimeError):
        runtime.get_key_builder()


def test_getters_return_initialized_objects():
    """Getters should return initialized singleton objects."""
    manager = MagicMock()
    manager.client = object()
    cache = object()
    locks = object()
    keys = object()
    runtime._manager = manager
    runtime._cache = cache
    runtime._locks = locks
    runtime._keys = keys

    assert runtime.get_redis_manager() is manager
    assert runtime.get_redis_client() is manager.client
    assert runtime.get_cache() is cache
    assert runtime.get_lock_manager() is locks
    assert runtime.get_key_builder() is keys


def test_build_key_builder_reuses_initialized_singleton():
    """build_key_builder should reuse the shared builder for the service prefix."""
    keys = object()
    runtime._keys = keys
    assert runtime.build_key_builder() is keys


def test_build_key_builder_creates_override_prefix(monkeypatch):
    """build_key_builder should support alternate prefixes without init coupling."""
    builder = MagicMock()
    key_builder_ctor = MagicMock(return_value=builder)
    monkeypatch.setattr(runtime, "KeyBuilder", key_builder_ctor)

    result = runtime.build_key_builder("other-service")

    assert result is builder
    key_builder_ctor.assert_called_once_with(prefix="other-service")

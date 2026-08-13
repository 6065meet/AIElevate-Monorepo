"""Unit tests for Redis runtime lifecycle helpers."""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

import app.runtime.redis_runtime as runtime


def _reset_runtime_state() -> None:
    runtime._manager = None
    runtime._cache = None
    runtime._locks = None
    runtime._keys = None


@pytest.fixture(autouse=True)
def reset_runtime_state() -> None:
    """Reset module globals before and after each test."""
    _reset_runtime_state()
    yield
    _reset_runtime_state()


def test_key_prefix_with_and_without_env(monkeypatch: pytest.MonkeyPatch) -> None:
    """Key prefix should include environment only when non-empty."""
    monkeypatch.setattr(
        runtime.settings, "AILEVATE_CUSTOMER_ENVIRONMENT", "prod", raising=False
    )
    monkeypatch.setattr(runtime.settings, "SERVICE_NAME", "svc", raising=False)
    assert runtime._key_prefix() == "svc:prod"

    monkeypatch.setattr(
        runtime.settings, "AILEVATE_CUSTOMER_ENVIRONMENT", "  ", raising=False
    )
    assert runtime._key_prefix() == "svc"


@pytest.mark.asyncio
async def test_init_runtime_and_accessors(monkeypatch: pytest.MonkeyPatch) -> None:
    """Runtime init should wire manager/cache/locks/keys and accessors."""
    manager = SimpleNamespace(ping=AsyncMock(), close=AsyncMock(), client=object())
    cache_obj = object()
    lock_obj = object()
    key_builder_obj = object()

    monkeypatch.setattr(runtime, "RedisManager", lambda: manager)
    monkeypatch.setattr(
        runtime, "Cache", lambda mgr, key_prefix: cache_obj if mgr is manager else None
    )
    monkeypatch.setattr(
        runtime,
        "LockManager",
        lambda mgr, key_prefix: lock_obj if mgr is manager else None,
    )
    monkeypatch.setattr(runtime, "KeyBuilder", lambda prefix: key_builder_obj)

    await runtime.init_redis_runtime()

    manager.ping.assert_awaited_once()
    assert runtime.get_redis_manager() is manager
    assert runtime.get_redis_client() is manager.client
    assert runtime.get_cache() is cache_obj
    assert runtime.get_lock_manager() is lock_obj
    assert runtime.get_key_builder() is key_builder_obj


@pytest.mark.asyncio
async def test_init_runtime_is_idempotent(monkeypatch: pytest.MonkeyPatch) -> None:
    """Second init call should short-circuit when manager already exists."""
    existing = SimpleNamespace(close=AsyncMock(), client=object())
    runtime._manager = existing

    def _should_not_call():
        raise AssertionError

    monkeypatch.setattr(runtime, "RedisManager", _should_not_call)
    await runtime.init_redis_runtime()
    assert runtime.get_redis_manager() is existing


@pytest.mark.asyncio
async def test_close_runtime_resets_state() -> None:
    """Runtime close should close manager and clear global objects."""
    manager = SimpleNamespace(ping=AsyncMock(), close=AsyncMock(), client=object())
    runtime._manager = manager
    runtime._cache = object()
    runtime._locks = object()
    runtime._keys = object()

    await runtime.close_redis_runtime()

    manager.close.assert_awaited_once()
    with pytest.raises(RuntimeError):
        runtime.get_redis_manager()
    with pytest.raises(RuntimeError):
        runtime.get_cache()
    with pytest.raises(RuntimeError):
        runtime.get_lock_manager()
    with pytest.raises(RuntimeError):
        runtime.get_key_builder()


@pytest.mark.asyncio
async def test_close_runtime_noop_when_uninitialized() -> None:
    """Closing without initialization should be a no-op."""
    await runtime.close_redis_runtime()

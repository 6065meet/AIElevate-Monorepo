"""Tests for setup lock helpers."""

from unittest.mock import AsyncMock

import pytest

import app.core.locks as locks_mod
from app.core.locks import BootstrapLockNotAcquired, RedisBootstrapLock


class _FakeManager:
    def __init__(self) -> None:
        """Create fake Redis manager methods used by the lock helper."""
        self.ping = AsyncMock(return_value=True)
        self.close = AsyncMock(return_value=None)


class _FakeHandle:
    def __init__(self, manager: _FakeManager) -> None:
        """Create a fake lock handle with release tracking."""
        self.key = "lock:key"
        self.token = "token"
        self.manager = manager
        self.release = AsyncMock(return_value=True)


@pytest.mark.asyncio
async def test_redis_bootstrap_lock_acquires_and_releases(monkeypatch):
    """Lock context acquires, releases, and closes its Redis manager."""
    manager = _FakeManager()
    handle = _FakeHandle(manager)
    acquire = AsyncMock(return_value=handle)

    class _FakeLockManager:
        def __init__(self, received_manager) -> None:
            assert received_manager is manager

        async def acquire(self, *args, **kwargs):
            return await acquire(*args, **kwargs)

    monkeypatch.setattr(locks_mod, "RedisManager", lambda: manager)
    monkeypatch.setattr(locks_mod, "LockManager", _FakeLockManager)

    async with RedisBootstrapLock(
        "config_apply",
        ttl_s=120,
        heartbeat_interval_s=120,
    ):
        pass

    acquire.assert_awaited_once()
    handle.release.assert_awaited_once()
    manager.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_redis_bootstrap_lock_raises_when_not_acquired(monkeypatch):
    """Lock acquisition failure maps to BootstrapLockNotAcquired."""
    manager = _FakeManager()
    acquire = AsyncMock(return_value=None)

    class _FakeLockManager:
        def __init__(self, received_manager) -> None:
            assert received_manager is manager

        async def acquire(self, *args, **kwargs):
            return await acquire(*args, **kwargs)

    monkeypatch.setattr(locks_mod, "RedisManager", lambda: manager)
    monkeypatch.setattr(locks_mod, "LockManager", _FakeLockManager)

    with pytest.raises(BootstrapLockNotAcquired):
        async with RedisBootstrapLock("config_apply"):
            pass

    manager.close.assert_awaited_once()

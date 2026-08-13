"""Unit tests for Redis bootstrap lock behavior."""

from __future__ import annotations

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

import app.core.locks as locks


class _OwnerTask:
    def __init__(self) -> None:
        self.cancelled = False

    def done(self) -> bool:
        return False

    def cancel(self) -> None:
        self.cancelled = True


@pytest.mark.asyncio
async def test_bootstrap_lock_not_acquired(monkeypatch: pytest.MonkeyPatch) -> None:
    """Context entry should raise when distributed lock cannot be acquired."""
    manager = SimpleNamespace(acquire=AsyncMock(return_value=None))
    monkeypatch.setattr(locks, "get_lock_manager", lambda: manager)

    with pytest.raises(locks.BootstrapLockNotAcquired):
        async with locks.RedisBootstrapLock("bootstrap", wait_s=0):
            pass


@pytest.mark.asyncio
async def test_bootstrap_lock_release_on_exit(monkeypatch: pytest.MonkeyPatch) -> None:
    """Context exit should release handle when lock acquisition succeeds."""
    handle = SimpleNamespace(key="k", token="t", release=AsyncMock())
    manager = SimpleNamespace(acquire=AsyncMock(return_value=handle))
    client = SimpleNamespace(eval=AsyncMock(return_value=1))

    monkeypatch.setattr(locks, "get_lock_manager", lambda: manager)
    monkeypatch.setattr(locks, "get_redis_client", lambda: client)

    async with locks.RedisBootstrapLock(
        "bootstrap", ttl_s=10, heartbeat_interval_s=60, wait_s=0
    ):
        pass

    handle.release.assert_awaited_once()


@pytest.mark.asyncio
async def test_heartbeat_marks_ownership_lost_and_cancels_owner(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Heartbeat should flag ownership loss and cancel owner task on renew failure."""
    handle = SimpleNamespace(key="lock:key", token="owner-token", release=AsyncMock())
    client = SimpleNamespace(eval=AsyncMock(return_value=0))
    monkeypatch.setattr(locks, "get_redis_client", lambda: client)

    lock = locks.RedisBootstrapLock("bootstrap", ttl_s=10, heartbeat_interval_s=0)
    lock._handle = handle
    owner = _OwnerTask()
    lock._owner_task = owner

    await lock._heartbeat_loop()

    assert lock._ownership_lost is True
    assert owner.cancelled is True
    client.eval.assert_awaited_once_with(
        locks._RENEW_LOCK_SCRIPT, 1, "lock:key", "owner-token", 10
    )


@pytest.mark.asyncio
async def test_exit_raises_when_ownership_was_lost() -> None:
    """Exit should surface ownership-lost failure to the caller."""
    lock = locks.RedisBootstrapLock("bootstrap", wait_s=0)
    lock._stopped = asyncio.Event()
    lock._ownership_lost = True
    lock._heartbeat_task = None
    lock._handle = None

    with pytest.raises(locks.BootstrapLockOwnershipLost):
        await lock.__aexit__(None, None, None)


def test_lock_config_values_are_normalized() -> None:
    """Invalid lock config values should be normalized to safe minimums."""
    lock = locks.RedisBootstrapLock(
        "bootstrap", ttl_s=0, heartbeat_interval_s=0, wait_s=-5
    )
    assert lock._ttl_s == 1
    assert lock._heartbeat_interval_s == 1
    assert lock._wait_s == 0.0

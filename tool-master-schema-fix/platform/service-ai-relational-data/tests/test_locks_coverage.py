"""Coverage tests for Redis bootstrap lock internals."""

import asyncio
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.core.locks import (
    BootstrapLockOwnershipLost,
    RedisBootstrapLock,
)


@pytest.mark.asyncio
async def test_shared_setup_lock_heartbeat_loop():
    """Heartbeat loop renews the lock until stopped."""
    mock_redis = AsyncMock()
    mock_redis.eval = AsyncMock(return_value=1)

    lock = RedisBootstrapLock("test_lock")
    lock._heartbeat_interval_s = 0.01
    lock._handle = MagicMock()
    lock._handle.manager.client = mock_redis
    lock._handle.key = "key"
    lock._handle.token = "token"

    task = asyncio.create_task(lock._heartbeat_loop())
    await asyncio.sleep(0.02)
    lock._stopped.set()
    await task

    mock_redis.eval.assert_called()


@pytest.mark.asyncio
async def test_shared_setup_lock_heartbeat_loss():
    """Heartbeat loop marks ownership lost when renewal fails."""
    mock_redis = AsyncMock()
    mock_redis.eval = AsyncMock(return_value=0)

    lock = RedisBootstrapLock("test_lock")
    lock._heartbeat_interval_s = 0.01
    lock._handle = MagicMock()
    lock._handle.manager.client = mock_redis
    lock._handle.key = "key"
    lock._handle.token = "token"
    lock._owner_task = asyncio.create_task(asyncio.sleep(1))

    task = asyncio.create_task(lock._heartbeat_loop())
    await asyncio.sleep(0.05)
    lock._stopped.set()
    await task

    assert lock._ownership_lost


@pytest.mark.asyncio
async def test_shared_setup_lock_heartbeat_error():
    """Heartbeat loop exits gracefully on Redis error."""
    mock_redis = AsyncMock()
    mock_redis.eval = AsyncMock(side_effect=Exception("Redis dead"))

    lock = RedisBootstrapLock("test_lock")
    lock._heartbeat_interval_s = 0.01
    lock._handle = MagicMock()
    lock._handle.manager.client = mock_redis

    task = asyncio.create_task(lock._heartbeat_loop())
    await asyncio.sleep(0.05)
    lock._stopped.set()
    await task

    assert not lock._ownership_lost


@pytest.mark.asyncio
async def test_shared_setup_lock_release_lost():
    """Lock release still runs and ownership lost is raised after exit."""
    lock = RedisBootstrapLock("test_lock")
    lock._ownership_lost = True
    lock._handle = MagicMock()
    lock._handle.release = AsyncMock()
    lock._manager = MagicMock()
    lock._manager.close = AsyncMock()
    lock._heartbeat_task = asyncio.create_task(asyncio.sleep(1))

    release = lock._handle.release
    with pytest.raises(BootstrapLockOwnershipLost):
        await lock.__aexit__(None, None, None)

    release.assert_awaited()


@pytest.mark.asyncio
async def test_shared_setup_lock_release_normal():
    """Lock release awaits handle release and manager close on normal exit."""
    lock = RedisBootstrapLock("test_lock")
    lock._ownership_lost = False
    lock._handle = MagicMock()
    lock._handle.release = AsyncMock()
    lock._manager = MagicMock()
    lock._manager.close = AsyncMock()
    lock._heartbeat_task = asyncio.create_task(asyncio.sleep(1))

    release = lock._handle.release
    close = lock._manager.close
    await lock.__aexit__(None, None, None)

    release.assert_awaited()
    close.assert_awaited()

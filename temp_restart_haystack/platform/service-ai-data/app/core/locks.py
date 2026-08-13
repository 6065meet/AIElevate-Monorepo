"""Asynchronous file lock implementation."""

from __future__ import annotations

import asyncio
import contextlib
import os
import platform

from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client.models.lock import LockHandle

from app.core.config import settings
from app.runtime.redis_runtime import get_lock_manager, get_redis_client

if platform.system() == "Windows":
    import msvcrt  # pragma: no cover
else:
    import fcntl  # pragma: no cover

logger = setup_logging()

# Why Lua is used here (instead of a Python WATCH/MULTI transaction):
# - The heartbeat must do a "check ownership token + extend TTL" as one
#   server-side atomic operation.
# - If split into multiple client round-trips, we risk races under heavy
#   contention or near-expiry timing windows.
# - A small Lua script keeps correctness local to Redis and avoids optimistic
#   retry loops in Python.
#
# Script behavior:
# 1) Read current lock value for KEY[1]
# 2) Compare it against ARGV[1] (our lock token)
# 3) If token matches, extend lock TTL to ARGV[2] seconds
# 4) Return 1 on success, 0 when ownership is lost/mismatched
#
# This is the same ownership model used by token-safe lock release: only the
# lock holder can mutate lock state.
_RENEW_LOCK_SCRIPT = """
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('EXPIRE', KEYS[1], ARGV[2])
else
  return 0
end
"""


class BootstrapLockNotAcquired(RuntimeError):
    """Raised when bootstrap lock cannot be acquired."""


class BootstrapLockOwnershipLost(RuntimeError):
    """Raised when a holder loses ownership of a distributed lock."""


class AsyncFileLock:
    """Asynchronous file lock for cross-platform use."""

    def __init__(self, path: str) -> None:
        """Initialize the file lock."""
        self._path = path
        self._loop = asyncio.get_event_loop()
        self._fd: int | None = None

    async def __aenter__(self):
        """Enter the async context, acquiring the lock."""
        self._fd = await self._loop.run_in_executor(
            None, os.open, self._path, os.O_CREAT | os.O_RDWR
        )
        if platform.system() == "Windows":  # pragma: no cover
            await self._loop.run_in_executor(
                None, msvcrt.locking, self._fd, msvcrt.LK_LOCK, 1
            )
        else:
            await self._loop.run_in_executor(
                None, fcntl.flock, self._fd, fcntl.LOCK_EX
            )  # pragma: no cover
        return self

    async def __aexit__(self, exc_type, exc, tb):
        """Exit the async context, releasing the lock."""
        if self._fd is None:
            return
        if platform.system() == "Windows":  # pragma: no cover
            await self._loop.run_in_executor(
                None, msvcrt.locking, self._fd, msvcrt.LK_UNLCK, 1
            )
        else:
            await self._loop.run_in_executor(
                None, fcntl.flock, self._fd, fcntl.LOCK_UN
            )  # pragma: no cover
        await self._loop.run_in_executor(None, os.close, self._fd)
        self._fd = None


class RedisBootstrapLock:
    """Redis lock wrapper with heartbeat-based TTL renewal.

    This lock coordinates long-running bootstrap activity across processes/pods.
    The initial lock TTL is intentionally finite. A background heartbeat extends
    TTL while work is still active, which gives us two safety properties:
    - Liveness: if a worker crashes, lock eventually expires and another worker
      can proceed.
    - Exclusivity: active owner renews lock before expiry to prevent duplicate
      bootstrap runs.
    """

    def __init__(
        self,
        lock_name: str,
        *,
        ttl_s: int | None = None,
        heartbeat_interval_s: int | None = None,
        wait_s: float | None = None,
    ) -> None:
        """Initialize the RedisBootstrapLock."""
        self._lock_name = lock_name
        raw_ttl_s = ttl_s if ttl_s is not None else settings.BOOTSTRAP_LOCK_TTL_S
        raw_heartbeat_s = (
            heartbeat_interval_s
            if heartbeat_interval_s is not None
            else settings.BOOTSTRAP_LOCK_HEARTBEAT_INTERVAL_S
        )
        raw_wait_s = wait_s if wait_s is not None else settings.BOOTSTRAP_LOCK_WAIT_S

        # Guard against invalid env/config values that could create non-expiring
        # or otherwise pathological lock behavior.
        self._ttl_s = max(1, int(raw_ttl_s))
        self._heartbeat_interval_s = max(1, int(raw_heartbeat_s))
        self._wait_s = max(0.0, float(raw_wait_s))
        if self._ttl_s != int(raw_ttl_s):
            logger.warning(
                "Adjusted non-positive lock ttl_s for %s: raw=%s normalized=%s",
                self._lock_name,
                raw_ttl_s,
                self._ttl_s,
            )
        if self._heartbeat_interval_s != int(raw_heartbeat_s):
            logger.warning(
                "Adjusted non-positive heartbeat interval for %s: raw=%s "
                "normalized=%s",
                self._lock_name,
                raw_heartbeat_s,
                self._heartbeat_interval_s,
            )
        if self._wait_s != float(raw_wait_s):
            logger.warning(
                "Adjusted negative lock wait for %s: raw=%s normalized=%s",
                self._lock_name,
                raw_wait_s,
                self._wait_s,
            )

        self._handle: LockHandle | None = None
        self._heartbeat_task: asyncio.Task | None = None
        self._owner_task: asyncio.Task | None = None
        self._stopped = asyncio.Event()
        self._ownership_lost = False

    async def __aenter__(self) -> RedisBootstrapLock:
        """Enter the async context, acquiring the Redis lock."""
        handle = await get_lock_manager().acquire(
            self._lock_name,
            ttl_s=self._ttl_s,
            blocking=True,
            wait_s=self._wait_s,
            poll_s=0.2,
        )
        if handle is None:
            raise BootstrapLockNotAcquired(
                f"Unable to acquire bootstrap lock: {self._lock_name}"
            )
        self._handle = handle
        self._owner_task = asyncio.current_task()
        self._stopped.clear()
        self._ownership_lost = False
        self._heartbeat_task = asyncio.create_task(self._heartbeat_loop())
        return self

    async def __aexit__(self, exc_type, exc, tb) -> None:
        """Exit the async context, releasing the Redis lock and stopping the heartbeat."""  # noqa: E501
        self._stopped.set()
        if self._heartbeat_task is not None:
            self._heartbeat_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._heartbeat_task
        if self._handle is not None:
            await self._handle.release()
            self._handle = None
        self._owner_task = None
        if self._ownership_lost and (
            exc_type is None or exc_type is asyncio.CancelledError
        ):
            raise BootstrapLockOwnershipLost(
                f"Lost distributed lock ownership: {self._lock_name}"
            )

    async def _heartbeat_loop(self) -> None:
        """Extend lock TTL periodically while ownership is retained."""
        if self._handle is None:
            return
        key = self._handle.key
        token = self._handle.token
        while not self._stopped.is_set():
            try:
                await asyncio.wait_for(
                    self._stopped.wait(), timeout=float(self._heartbeat_interval_s)
                )
                break
            except asyncio.TimeoutError:
                pass
            try:
                renewed = await get_redis_client().eval(
                    _RENEW_LOCK_SCRIPT, 1, key, token, int(self._ttl_s)
                )
                if not renewed:
                    self._ownership_lost = True
                    logger.warning(
                        "Bootstrap lock heartbeat failed (lost ownership): %s",
                        self._lock_name,
                    )
                    if self._owner_task is not None and not self._owner_task.done():
                        self._owner_task.cancel()
                    break
            except Exception as exc:  # pragma: no cover - defensive logging
                logger.error(
                    "Bootstrap lock heartbeat error for %s: %s",
                    self._lock_name,
                    exc,
                    exc_info=True,
                )

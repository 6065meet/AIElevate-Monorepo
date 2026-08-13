"""Distributed locks for setup and bootstrap coordination."""

from __future__ import annotations

import asyncio
import contextlib

from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client.client import RedisManager
from library_ai_redis_client.keys import KeyBuilder
from library_ai_redis_client.lock import LockManager
from library_ai_redis_client.models.lock import LockHandle

from app.core.config import settings

logger = setup_logging("service-ai-relational-data")

_RENEW_LOCK_SCRIPT = """
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('EXPIRE', KEYS[1], ARGV[2])
else
  return 0
end
"""


class BootstrapLockNotAcquired(RuntimeError):
    """Raised when a setup/bootstrap lock cannot be acquired."""


class BootstrapLockOwnershipLost(RuntimeError):
    """Raised when an active setup lock loses ownership."""


class RedisBootstrapLock:
    """Redis setup lock with TTL renewal while the owner is active."""

    def __init__(
        self,
        lock_name: str,
        *,
        ttl_s: int = 120,
        heartbeat_interval_s: int | None = None,
        wait_s: float = 0.0,
    ) -> None:
        """Initialize the lock with bounded wait behavior."""
        self._lock_name = lock_name
        self._ttl_s = max(1, int(ttl_s))
        self._heartbeat_interval_s = max(
            1,
            int(
                heartbeat_interval_s
                if heartbeat_interval_s is not None
                else max(1, self._ttl_s // 4)
            ),
        )
        self._wait_s = max(0.0, float(wait_s))
        self._manager: RedisManager | None = None
        self._handle: LockHandle | None = None
        self._heartbeat_task: asyncio.Task | None = None
        self._owner_task: asyncio.Task | None = None
        self._ownership_lost = False
        self._stopped = asyncio.Event()

    async def __aenter__(self) -> RedisBootstrapLock:
        """Acquire the Redis lock or raise when another worker owns it."""
        self._manager = RedisManager()
        await self._manager.ping()
        keys = KeyBuilder(prefix=settings.REDIS_KEY_PREFIX)
        lock_key = keys.ns("lock", version=1).key(self._lock_name)
        self._handle = await LockManager(self._manager).acquire(
            lock_key,
            ttl_s=self._ttl_s,
            blocking=True,
            wait_s=self._wait_s,
        )
        if self._handle is None:
            await self._manager.close()
            self._manager = None
            raise BootstrapLockNotAcquired(
                f"Unable to acquire setup lock: {self._lock_name}"
            )
        self._stopped.clear()
        self._owner_task = asyncio.current_task()
        self._ownership_lost = False
        self._heartbeat_task = asyncio.create_task(self._heartbeat_loop())
        return self

    async def __aexit__(self, exc_type, exc, tb) -> None:
        """Release the Redis lock and close the manager."""
        self._stopped.set()
        if self._heartbeat_task is not None:
            self._heartbeat_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._heartbeat_task
            self._heartbeat_task = None
        if self._handle is not None:
            await self._handle.release()
            self._handle = None
        if self._manager is not None:
            await self._manager.close()
            self._manager = None
        self._owner_task = None
        if self._ownership_lost and (
            exc_type is None or exc_type is asyncio.CancelledError
        ):
            raise BootstrapLockOwnershipLost(
                f"Lost setup lock ownership: {self._lock_name}"
            )

    async def _heartbeat_loop(self) -> None:
        """Renew the Redis lock TTL until the context exits."""
        if self._handle is None:
            return
        while not self._stopped.is_set():
            try:
                await asyncio.wait_for(
                    self._stopped.wait(),
                    timeout=float(self._heartbeat_interval_s),
                )
                return
            except asyncio.TimeoutError:
                pass

            try:
                renewed = await self._handle.manager.client.eval(
                    _RENEW_LOCK_SCRIPT,
                    1,
                    self._handle.key,
                    self._handle.token,
                    self._ttl_s,
                )
            except Exception as exc:
                logger.error(
                    "Setup lock heartbeat error for %s: %s",
                    self._lock_name,
                    exc,
                    exc_info=True,
                )
                return
            if renewed:
                continue

            self._ownership_lost = True
            logger.warning("Lost setup lock ownership: %s", self._lock_name)
            if self._owner_task is not None and not self._owner_task.done():
                self._owner_task.cancel()
                return

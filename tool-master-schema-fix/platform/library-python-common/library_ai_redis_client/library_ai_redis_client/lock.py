"""Best-effort async distributed lock primitives for Redis."""

from __future__ import annotations

import asyncio
import time
import uuid

from redis.exceptions import RedisError

from library_ai_redis_client.client import RedisManager
from library_ai_redis_client.models.lock import LockHandle, LockSettings, RedisLockError


class LockManager:
    """Acquire and manage best-effort async Redis locks.

    This manager uses Redis `SET key token NX EX ttl` for acquisition and relies
    on token ownership checks during release through `LockHandle`.
    """

    def __init__(
        self,
        manager: RedisManager,
        *,
        key_prefix: str = "",
        settings: LockSettings | None = None,
    ) -> None:
        """Initialize an async lock manager.

        Args:
            manager: Redis manager that provides async client access.
            key_prefix: Optional prefix applied to lock keys.
            settings: Optional lock behavior settings.

        """
        self._manager = manager
        self._client = manager.client
        self._prefix = key_prefix.strip(":")
        self._settings = settings or LockSettings()

    async def acquire(
        self,
        key: str,
        ttl_s: int | None = None,
        blocking: bool = False,
        wait_s: float = 0.0,
        poll_s: float = 0.05,
    ) -> LockHandle | None:
        """Acquire a lock handle using Redis `SET NX EX`.

        Args:
            key: Logical lock key.
            ttl_s: Optional lock TTL; defaults to `settings.default_ttl_s`.
            blocking: Whether to retry acquisition until timeout.
            wait_s: Total wait time when `blocking=True`.
            poll_s: Sleep interval between retries when blocking.

        Returns:
            LockHandle | None: Lock handle on success, otherwise None.

        Raises:
            ValueError: If TTL or key validation fails.
            RedisLockError: If Redis fails and fail-open mode is disabled.

        """
        ttl = self._settings.default_ttl_s if ttl_s is None else ttl_s
        if ttl <= 0:
            raise ValueError("ttl_s must be > 0")

        lock_key = self._lock_key(key)
        token = uuid.uuid4().hex
        deadline = time.monotonic() + max(wait_s, 0.0)

        while True:
            try:
                acquired = await self._client.set(lock_key, token, nx=True, ex=ttl)
            except RedisError as exc:
                if self._settings.fail_open:
                    return None
                raise RedisLockError("Redis lock acquire failed") from exc

            if acquired:
                return LockHandle(
                    key=lock_key,
                    token=token,
                    ttl_s=ttl,
                    manager=self._manager,
                    fail_open=self._settings.fail_open,
                )

            if not blocking or time.monotonic() >= deadline:
                return None
            await asyncio.sleep(max(poll_s, 0.0))

    def _lock_key(self, key: str) -> str:
        """Build a fully qualified lock key.

        Args:
            key: Logical lock key.

        Returns:
            str: Lock key with prefix and suffix applied.

        Raises:
            ValueError: If key is empty after trimming.

        """
        raw = str(key).strip()
        if not raw:
            raise ValueError("key cannot be empty")

        prefixed = f"{self._prefix}:{raw}" if self._prefix else raw
        if self._settings.key_suffix and not prefixed.endswith(
            self._settings.key_suffix
        ):
            return f"{prefixed}{self._settings.key_suffix}"
        return prefixed

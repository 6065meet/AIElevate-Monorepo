"""Typed Redis-backed state storage helpers."""

from __future__ import annotations

from typing import Any

from redis.exceptions import RedisError

from library_ai_redis_client.client import RedisManager
from library_ai_redis_client.codec import JsonCodec


class RedisStateError(Exception):
    """State operation failure in fail-closed mode."""


class StateStore:
    """Store structured JSON state payloads in Redis."""

    def __init__(
        self,
        manager: RedisManager,
        *,
        fail_open: bool = True,
    ) -> None:
        """Initialize the state store."""
        self._manager = manager
        self._client = manager.client
        self._codec = JsonCodec()
        self._fail_open = fail_open

    async def get_json(self, key: str) -> dict[str, Any] | None:
        """Get a JSON object from Redis."""
        try:
            raw = await self._client.get(key)
        except RedisError as exc:
            if self._fail_open:
                return None
            raise RedisStateError("Redis state read failed") from exc

        if raw is None:
            return None
        if isinstance(raw, str):
            raw = raw.encode("utf-8")
        return self._codec.loads(raw)

    async def set_json(
        self,
        key: str,
        payload: dict[str, Any],
        *,
        ttl_s: int | None = None,
    ) -> bool:
        """Write a JSON object to Redis with optional TTL."""
        try:
            encoded = self._codec.dumps(payload)
            if ttl_s is None:
                return bool(await self._client.set(key, encoded))
            if ttl_s <= 0:
                raise ValueError("ttl_s must be > 0")
            return bool(await self._client.set(key, encoded, ex=ttl_s))
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisStateError("Redis state write failed") from exc

    async def delete(self, key: str) -> bool:
        """Delete a state key if it exists."""
        try:
            return bool(await self._client.delete(key))
        except RedisError as exc:
            if self._fail_open:
                return False
            raise RedisStateError("Redis state delete failed") from exc

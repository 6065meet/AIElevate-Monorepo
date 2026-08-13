"""Async Redis cache primitives with TTL and stampede controls."""

from __future__ import annotations

import asyncio
import random
import time
from collections.abc import Awaitable, Callable, Sequence
from typing import Any, Generic, TypeVar

from redis.exceptions import RedisError

from library_ai_redis_client.client import RedisManager
from library_ai_redis_client.codec import BytesCodec, Codec, CodecError, JsonCodec
from library_ai_redis_client.lock import LockManager
from library_ai_redis_client.models.cache import CacheEvent, CacheSettings
from library_ai_redis_client.models.lock import LockSettings

T = TypeVar("T")


class Cache(Generic[T]):
    """High-level async cache helper built on top of redis.asyncio.

    This class enforces TTL discipline, normalizes serialization through codecs,
    and supports optional stampede mitigation for `get_or_set_json`.
    """

    def __init__(
        self,
        manager: RedisManager,
        *,
        key_prefix: str = "",
        settings: CacheSettings | None = None,
        codec: Codec | None = None,
        on_event: Callable[[CacheEvent], None] | None = None,
    ) -> None:
        """Initialize cache primitives.

        Args:
            manager: Redis manager that owns the underlying async client.
            key_prefix: Optional prefix applied to all cache keys.
            settings: Optional cache behavior settings.
            codec: Optional codec for JSON-oriented operations.
            on_event: Optional callback for cache instrumentation events.

        """
        self._manager = manager
        self._client = manager.client
        self._prefix = key_prefix.strip(":")
        self._settings = settings or CacheSettings()
        self._codec = codec or JsonCodec()
        self._bytes_codec = BytesCodec()
        self._on_event = on_event
        self._stampede_locks = LockManager(
            manager,
            settings=LockSettings(
                default_ttl_s=self._settings.stampede_lock_ttl_s,
                fail_open=True,
                key_suffix=":_lock",
            ),
        )

    async def get_bytes(self, key: str) -> bytes | None:
        """Get a raw bytes value from cache.

        Args:
            key: Logical cache key.

        Returns:
            bytes | None: Cached bytes payload, or None on miss/fail-open read.

        Raises:
            RedisError: If Redis fails and fail-open reads are disabled.

        """
        start = time.perf_counter()
        full_key = self._full_key(key)
        try:
            result = await self._client.get(full_key)
            if result is None:
                self._emit("get_bytes", start, full_key, hit=False)
                return None
            payload = self._bytes_codec.loads(result)
            self._emit("get_bytes", start, full_key, hit=True)
            return payload
        except RedisError as exc:
            self._emit("get_bytes", start, full_key, hit=False, exc=exc)
            if self._settings.fail_open_reads:
                return None
            raise

    async def set_bytes(self, key: str, value: bytes, ttl_s: int) -> bool:
        """Set a raw bytes value with TTL enforcement.

        Args:
            key: Logical cache key.
            value: Bytes payload to store.
            ttl_s: Requested TTL in seconds.

        Returns:
            bool: True on successful write, else False in fail-open mode.

        Raises:
            ValueError: If TTL or key validation fails.
            RedisError: If Redis fails and fail-open writes are disabled.

        """
        start = time.perf_counter()
        full_key = self._full_key(key)
        ttl = self._effective_ttl(ttl_s)
        payload = self._bytes_codec.dumps(value)
        try:
            result = await self._client.set(full_key, payload, ex=ttl)
            ok = bool(result)
            self._emit("set_bytes", start, full_key, hit=ok)
            return ok
        except RedisError as exc:
            self._emit("set_bytes", start, full_key, hit=False, exc=exc)
            if self._settings.fail_open_writes:
                return False
            raise

    async def delete(self, *keys: str) -> int:
        """Delete one or more keys.

        Args:
            *keys: Logical cache keys.

        Returns:
            int: Number of keys deleted, or 0 in fail-open mode on errors.

        Raises:
            RedisError: If Redis fails and fail-open writes are disabled.

        """
        start = time.perf_counter()
        full_keys = [self._full_key(key) for key in keys]
        if not full_keys:
            return 0
        try:
            result = int(await self._client.delete(*full_keys))
            self._emit("delete", start, full_keys[0], hit=result > 0)
            return result
        except RedisError as exc:
            self._emit("delete", start, full_keys[0], hit=False, exc=exc)
            if self._settings.fail_open_writes:
                return 0
            raise

    async def get_json(self, key: str) -> Any | None:
        """Get and decode a JSON value.

        Args:
            key: Logical cache key.

        Returns:
            Any | None: Decoded value, or None on miss/decode failure.

        """
        payload = await self.get_bytes(key)
        if payload is None:
            return None
        try:
            return self._codec.loads(payload)
        except CodecError:
            return None

    async def set_json(self, key: str, value: Any, ttl_s: int) -> bool:
        """Encode and set a JSON value.

        Args:
            key: Logical cache key.
            value: JSON-serializable value.
            ttl_s: Requested TTL in seconds.

        Returns:
            bool: True on successful write, else False in fail-open mode.

        """
        try:
            payload = self._codec.dumps(value)
        except CodecError:
            if self._settings.fail_open_writes:
                return False
            raise
        return await self.set_bytes(key, payload, ttl_s)

    async def mget_json(self, keys: Sequence[str]) -> list[Any | None]:
        """Get and decode multiple JSON values in order.

        Args:
            keys: Sequence of logical cache keys.

        Returns:
            list[Any | None]: Decoded values aligned with input key order.

        Raises:
            RedisError: If Redis fails and fail-open reads are disabled.

        """
        if not keys:
            return []

        full_keys = [self._full_key(key) for key in keys]
        try:
            values = await self._client.mget(full_keys)
        except RedisError:
            if self._settings.fail_open_reads:
                return [None for _ in keys]
            raise

        decoded: list[Any | None] = []
        for value in values:
            if value is None:
                decoded.append(None)
                continue
            try:
                payload = self._bytes_codec.loads(value)
                decoded.append(self._codec.loads(payload))
            except (CodecError, TypeError):
                decoded.append(None)
        return decoded

    async def get_or_set_json(
        self,
        key: str,
        ttl_s: int,
        loader: Callable[[], Awaitable[T]],
    ) -> T:
        """Return cached value or compute-and-cache with stampede controls.

        Args:
            key: Logical cache key.
            ttl_s: TTL used when writing computed value.
            loader: Async value loader executed on cache miss.

        Returns:
            T: Cached or newly computed value.

        """
        cached = await self.get_json(key)
        if cached is not None:
            return cached

        full_key = self._full_key(key)
        if not self._settings.enable_stampede_protection:
            computed = await loader()
            await self.set_json(key, computed, ttl_s)
            return computed

        handle = await self._stampede_locks.acquire(
            full_key,
            ttl_s=self._settings.stampede_lock_ttl_s,
            blocking=False,
        )
        if handle is not None:
            async with handle:
                fresh = await self.get_json(key)
                if fresh is not None:
                    return fresh
                computed = await loader()
                await self.set_json(key, computed, ttl_s)
                return computed

        deadline = time.monotonic() + self._settings.stampede_wait_s
        while time.monotonic() < deadline:
            value = await self.get_json(key)
            if value is not None:
                return value
            await asyncio.sleep(self._settings.stampede_wait_interval_s)

        computed = await loader()
        await self.set_json(key, computed, ttl_s)
        return computed

    def _full_key(self, key: str) -> str:
        """Validate and prefix a logical cache key.

        Args:
            key: Logical key string.

        Returns:
            str: Fully qualified key.

        Raises:
            ValueError: If key is empty after trimming.

        """
        key_value = str(key).strip()
        if not key_value:
            raise ValueError("key cannot be empty")
        if not self._prefix:
            return key_value
        return f"{self._prefix}:{key_value}"

    def _effective_ttl(self, ttl_s: int | None) -> int:
        """Validate, cap, and jitter TTL.

        Args:
            ttl_s: Requested TTL in seconds.

        Returns:
            int: Effective TTL used for write operations.

        Raises:
            ValueError: If TTL constraints are violated.

        """
        if self._settings.require_ttl and ttl_s is None:
            raise ValueError("ttl_s is required when require_ttl=True")
        if ttl_s is None:
            raise ValueError("ttl_s must be provided")
        if ttl_s <= 0:
            raise ValueError("ttl_s must be > 0")

        effective_ttl = ttl_s
        max_ttl = self._settings.max_ttl_s
        if max_ttl is not None:
            effective_ttl = min(effective_ttl, max_ttl)

        jitter_ratio = self._settings.ttl_jitter_ratio
        if jitter_ratio > 0:
            reduction = int(effective_ttl * random.uniform(0, jitter_ratio))
            effective_ttl = max(1, effective_ttl - reduction)

        return effective_ttl

    def _emit(
        self,
        operation: str,
        start: float,
        key: str,
        *,
        hit: bool | None,
        exc: Exception | None = None,
    ) -> None:
        """Emit an instrumentation event if a callback is configured.

        Args:
            operation: Cache operation name.
            start: Monotonic start timestamp.
            key: Key associated with the operation.
            hit: Optional hit/miss signal.
            exc: Optional exception raised during the operation.

        """
        if self._on_event is None:
            return
        event = CacheEvent(
            operation=operation,
            duration_ms=(time.perf_counter() - start) * 1000,
            key=key[:96],
            hit=hit,
            exception_type=type(exc).__name__ if exc else None,
        )
        self._on_event(event)

import pytest
from redis.exceptions import ConnectionError

from library_ai_redis_client.cache import Cache, CacheSettings
from library_ai_redis_client.client import RedisManager
from library_ai_redis_client.codec import CodecError, JsonCodec
from library_ai_redis_client.lock import LockManager, LockSettings
from library_ai_redis_client.models.lock import LockHandle, RedisLockError


class FakeRedis:
    """In-memory fake Redis client for testing cache and lock logic."""

    def __init__(self) -> None:
        """Initialize fake storage and error toggles."""
        self.store: dict[str, bytes] = {}
        self.raise_get = False
        self.raise_set = False
        self.raise_delete = False
        self.raise_mget = False
        self.raise_eval = False
        self.set_calls = 0

    async def get(self, key: str) -> bytes | None:
        """Simulate GET command."""
        if self.raise_get:
            raise ConnectionError("get failed")
        return self.store.get(key)

    async def set(
        self, key: str, value: bytes | str, ex: int, nx: bool = False
    ) -> bool:
        """Simulate SET command with optional NX and expiration (ignored)."""
        if self.raise_set:
            raise ConnectionError("set failed")
        self.set_calls += 1
        if nx and key in self.store:
            return False
        if isinstance(value, str):
            self.store[key] = value.encode("utf-8")
        else:
            self.store[key] = value
        return True

    async def delete(self, *keys: str) -> int:
        """Simulate DEL command."""
        if self.raise_delete:
            raise ConnectionError("delete failed")
        count = 0
        for key in keys:
            if key in self.store:
                del self.store[key]
                count += 1
        return count

    async def mget(self, keys: list[str]) -> list[bytes | None]:
        """Simulate MGET command."""
        if self.raise_mget:
            raise ConnectionError("mget failed")
        return [self.store.get(key) for key in keys]

    async def eval(self, script: str, num_keys: int, key: str, token: str) -> int:
        """Simulate a Lua script for lock release."""
        if self.raise_eval:
            raise ConnectionError("eval failed")
        value = self.store.get(key)
        if value is None:
            return 0
        if value.decode("utf-8") != token:
            return 0
        del self.store[key]
        return 1

    async def ping(self) -> bool:
        """Simulate Redis PING command."""
        return True


class FakeManager:
    """Minimal manager-like object exposing a fake async Redis client."""

    def __init__(self, client: FakeRedis) -> None:
        """Initialize manager wrapper with fake Redis client."""
        self.client = client


class BoomCodec(JsonCodec):
    """Codec that raises serialization errors."""

    def dumps(self, value: object) -> bytes:
        """Raise codec error for all dumps calls."""
        raise CodecError("boom")


@pytest.fixture
def manager() -> RedisManager:
    """Build a Redis manager backed by an in-memory fake client."""
    fake = FakeRedis()
    return FakeManager(fake)  # type: ignore[return-value]


@pytest.mark.asyncio
async def test_cache_set_get_json(manager: RedisManager) -> None:
    """Validate JSON cache set/get behavior."""
    cache = Cache(manager, settings=CacheSettings(ttl_jitter_ratio=0.0))

    assert await cache.set_json("k1", {"x": 1}, ttl_s=60)
    assert await cache.get_json("k1") == {"x": 1}


@pytest.mark.asyncio
async def test_cache_requires_positive_ttl(manager: RedisManager) -> None:
    """Validate cache rejects non-positive TTL values."""
    cache = Cache(manager)
    with pytest.raises(ValueError):
        await cache.set_json("k1", {"x": 1}, ttl_s=0)


@pytest.mark.asyncio
async def test_cache_get_or_set_loader_once_with_lock(manager: RedisManager) -> None:
    """Validate cache loader runs once with stampede locking."""
    cache = Cache(manager, settings=CacheSettings(ttl_jitter_ratio=0.0))

    calls = {"n": 0}

    async def loader() -> dict[str, int]:
        calls["n"] += 1
        return {"v": 1}

    first = await cache.get_or_set_json("k2", 60, loader)
    second = await cache.get_or_set_json("k2", 60, loader)

    assert first == {"v": 1}
    assert second == {"v": 1}
    assert calls["n"] == 1


@pytest.mark.asyncio
async def test_cache_read_fail_open_returns_none(manager: RedisManager) -> None:
    """Validate read errors return miss in fail-open mode."""
    manager.client.raise_get = True
    cache = Cache(manager, settings=CacheSettings(fail_open_reads=True))
    assert await cache.get_bytes("key") is None


@pytest.mark.asyncio
async def test_cache_read_fail_closed_raises(manager: RedisManager) -> None:
    """Validate read errors raise in fail-closed mode."""
    manager.client.raise_get = True
    cache = Cache(manager, settings=CacheSettings(fail_open_reads=False))
    with pytest.raises(ConnectionError):
        await cache.get_bytes("key")


@pytest.mark.asyncio
async def test_cache_write_fail_open_returns_false(manager: RedisManager) -> None:
    """Validate write errors return False in fail-open mode."""
    manager.client.raise_set = True
    cache = Cache(manager, settings=CacheSettings(fail_open_writes=True))
    assert await cache.set_bytes("key", b"v", ttl_s=5) is False


@pytest.mark.asyncio
async def test_cache_write_fail_closed_raises(manager: RedisManager) -> None:
    """Validate write errors raise in fail-closed mode."""
    manager.client.raise_set = True
    cache = Cache(manager, settings=CacheSettings(fail_open_writes=False))
    with pytest.raises(ConnectionError):
        await cache.set_bytes("key", b"v", ttl_s=5)


@pytest.mark.asyncio
async def test_cache_set_json_codec_fail_open_returns_false(
    manager: RedisManager,
) -> None:
    """Validate codec errors fail open on JSON writes when configured."""
    cache = Cache(
        manager, settings=CacheSettings(fail_open_writes=True), codec=BoomCodec()
    )
    assert await cache.set_json("k", {"a": 1}, 10) is False


@pytest.mark.asyncio
async def test_cache_set_json_codec_fail_closed_raises(manager: RedisManager) -> None:
    """Validate codec errors raise on JSON writes in fail-closed mode."""
    cache = Cache(
        manager, settings=CacheSettings(fail_open_writes=False), codec=BoomCodec()
    )
    with pytest.raises(CodecError):
        await cache.set_json("k", {"a": 1}, 10)


@pytest.mark.asyncio
async def test_cache_delete_empty_returns_zero(manager: RedisManager) -> None:
    """Validate deleting no keys returns zero."""
    cache = Cache(manager)
    assert await cache.delete() == 0


@pytest.mark.asyncio
async def test_cache_delete_fail_open_returns_zero(manager: RedisManager) -> None:
    """Validate delete errors return zero in fail-open mode."""
    manager.client.raise_delete = True
    cache = Cache(manager, settings=CacheSettings(fail_open_writes=True))
    assert await cache.delete("a") == 0


@pytest.mark.asyncio
async def test_cache_delete_fail_closed_raises(manager: RedisManager) -> None:
    """Validate delete errors raise in fail-closed mode."""
    manager.client.raise_delete = True
    cache = Cache(manager, settings=CacheSettings(fail_open_writes=False))
    with pytest.raises(ConnectionError):
        await cache.delete("a")


@pytest.mark.asyncio
async def test_cache_mget_json_handles_decode_errors(manager: RedisManager) -> None:
    """Validate mget_json maps decode failures to None entries."""
    manager.client.store["k1"] = b'{"x":1}'
    manager.client.store["k2"] = b"not-json"
    cache = Cache(manager)
    result = await cache.mget_json(["k1", "k2", "k3"])
    assert result == [{"x": 1}, None, None]


@pytest.mark.asyncio
async def test_cache_mget_fail_closed_raises(manager: RedisManager) -> None:
    """Validate mget errors raise when fail-open reads disabled."""
    manager.client.raise_mget = True
    cache = Cache(manager, settings=CacheSettings(fail_open_reads=False))
    with pytest.raises(ConnectionError):
        await cache.mget_json(["k"])


@pytest.mark.asyncio
async def test_cache_get_or_set_without_stampede(manager: RedisManager) -> None:
    """Validate get-or-set works without stampede locking enabled."""
    cache = Cache(manager, settings=CacheSettings(enable_stampede_protection=False))

    async def loader() -> dict[str, int]:
        return {"v": 10}

    result = await cache.get_or_set_json("plain", 20, loader)
    assert result == {"v": 10}


@pytest.mark.asyncio
async def test_cache_get_or_set_lock_contention_fallback(manager: RedisManager) -> None:
    """Validate get-or-set falls back to loader after lock contention wait."""
    cache = Cache(manager, settings=CacheSettings(stampede_wait_s=0.0))

    async def no_lock(*args: object, **kwargs: object) -> None:
        return None

    cache._stampede_locks.acquire = no_lock  # type: ignore[assignment]

    async def loader() -> dict[str, int]:
        return {"v": 99}

    result = await cache.get_or_set_json("contended", 10, loader)
    assert result == {"v": 99}


@pytest.mark.asyncio
async def test_cache_internal_key_and_ttl_validation(manager: RedisManager) -> None:
    """Validate internal key and TTL validation branches."""
    cache = Cache(manager)
    with pytest.raises(ValueError):
        cache._full_key("  ")
    with pytest.raises(ValueError):
        cache._effective_ttl(None)


@pytest.mark.asyncio
async def test_cache_emit_callback_includes_exception_type(
    manager: RedisManager,
) -> None:
    """Validate emit callback receives exception type metadata."""
    events: list[object] = []
    manager.client.raise_get = True
    cache = Cache(manager, on_event=lambda event: events.append(event))
    await cache.get_bytes("x")
    assert events
    assert events[0].exception_type == "ConnectionError"


@pytest.mark.asyncio
async def test_lock_manager_acquire_release(manager: RedisManager) -> None:
    """Validate lock acquire and release lifecycle."""
    locks = LockManager(manager, settings=LockSettings(default_ttl_s=5))
    handle = await locks.acquire("job:123")
    assert handle is not None
    assert await handle.release() is True


@pytest.mark.asyncio
async def test_lock_manager_non_blocking_conflict(manager: RedisManager) -> None:
    """Validate non-blocking lock acquire returns None on contention."""
    locks = LockManager(manager)
    first = await locks.acquire("job:123")
    assert first is not None
    second = await locks.acquire("job:123", blocking=False)
    assert second is None


@pytest.mark.asyncio
async def test_lock_manager_invalid_ttl_raises(manager: RedisManager) -> None:
    """Validate lock manager rejects non-positive TTL."""
    locks = LockManager(manager)
    with pytest.raises(ValueError):
        await locks.acquire("job:123", ttl_s=0)


@pytest.mark.asyncio
async def test_lock_manager_fail_closed_acquire_raises(manager: RedisManager) -> None:
    """Validate fail-closed lock acquire raises RedisLockError."""
    manager.client.raise_set = True
    locks = LockManager(manager, settings=LockSettings(fail_open=False))
    with pytest.raises(RedisLockError):
        await locks.acquire("job:123")


@pytest.mark.asyncio
async def test_lock_manager_blocking_retries(manager: RedisManager) -> None:
    """Validate blocking lock acquire retries until successful."""
    locks = LockManager(manager)
    attempts = {"n": 0}

    async def flaky_set(
        key: str, value: bytes | str, ex: int, nx: bool = False
    ) -> bool:
        attempts["n"] += 1
        if attempts["n"] == 1:
            return False
        return await FakeRedis.set(manager.client, key, value, ex, nx)  # type: ignore[misc]

    manager.client.set = flaky_set  # type: ignore[assignment]
    handle = await locks.acquire("job:retry", blocking=True, wait_s=0.2, poll_s=0.01)
    assert handle is not None


@pytest.mark.asyncio
async def test_lock_manager_lock_key_validation(manager: RedisManager) -> None:
    """Validate lock key generation and empty key rejection."""
    locks = LockManager(
        manager, key_prefix="pref", settings=LockSettings(key_suffix=":_lock")
    )
    assert locks._lock_key("a") == "pref:a:_lock"
    assert locks._lock_key("a:_lock") == "pref:a:_lock"
    with pytest.raises(ValueError):
        locks._lock_key("   ")


@pytest.mark.asyncio
async def test_lock_handle_fail_closed_release_raises(manager: RedisManager) -> None:
    """Validate fail-closed lock handle release raises RedisLockError."""
    manager.client.raise_eval = True
    handle = LockHandle(key="k", token="t", ttl_s=1, manager=manager, fail_open=False)
    with pytest.raises(RedisLockError):
        await handle.release()


@pytest.mark.asyncio
async def test_lock_handle_async_context_manager(manager: RedisManager) -> None:
    """Validate lock handle async context manager triggers release."""
    manager.client.store["k"] = b"tok"
    handle = LockHandle(key="k", token="tok", ttl_s=1, manager=manager)
    async with handle:
        pass
    assert "k" not in manager.client.store

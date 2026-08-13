"""Unit tests for Redis-backed bootstrap state helpers."""

from __future__ import annotations

import json
from unittest.mock import AsyncMock

import pytest

import app.core.bootstrap_state as state


class _FakeKeyBuilder:
    def join(self, *parts: str) -> str:
        return ":".join(parts)


class _FakeRedis:
    def __init__(self) -> None:
        self.store: dict[str, str] = {}
        self.pttl_values: dict[str, int] = {}

    async def set(
        self,
        key: str,
        value: str,
        nx: bool = False,
        ex: int | None = None,
    ) -> bool:
        if nx and key in self.store:
            return False
        self.store[key] = value
        return True

    async def delete(self, *keys: str) -> int:
        deleted = 0
        for key in keys:
            if self.store.pop(key, None) is not None:
                deleted += 1
        return deleted

    async def exists(self, key: str) -> int:
        return 1 if key in self.store else 0

    async def get(self, key: str) -> str | None:
        return self.store.get(key)

    async def pttl(self, key: str) -> int:
        if key in self.pttl_values:
            return self.pttl_values[key]
        return -2 if key not in self.store else -1

    async def scan(
        self, cursor: int = 0, match: str | None = None, count: int = 10
    ) -> tuple[int, list[str]]:
        import fnmatch

        keys = sorted(self.store.keys())
        if match:
            keys = [k for k in keys if fnmatch.fnmatch(k, match)]
        end = min(cursor + count, len(keys))
        next_cursor = 0 if end >= len(keys) else end
        return next_cursor, keys[cursor:end]


class _FakeLockHandle:
    def __init__(self) -> None:
        self.released = False

    async def release(self) -> None:
        self.released = True


@pytest.fixture
def fake_redis(monkeypatch: pytest.MonkeyPatch) -> _FakeRedis:
    """Provide a fake Redis + key builder for bootstrap-state helpers."""
    redis = _FakeRedis()
    monkeypatch.setattr(state, "get_redis_client", lambda: redis)
    monkeypatch.setattr(state, "get_key_builder", lambda: _FakeKeyBuilder())
    return redis


def test_decode_variants() -> None:
    """Decode helper should normalize bytes/str/other variants."""
    assert state._decode(None) is None
    assert state._decode(b"a") == "a"
    assert state._decode("b") == "b"
    assert state._decode(7) == "7"


def test_build_epoch_uses_build_id(monkeypatch: pytest.MonkeyPatch) -> None:
    """Build epoch should be derived from AILEVATE_CUSTOMER_BUILD_ID."""
    monkeypatch.setattr(state.settings, "AILEVATE_CUSTOMER_BUILD_ID", "build_123")
    assert state._build_epoch() == "build_123"


def test_build_epoch_falls_back_when_empty(monkeypatch: pytest.MonkeyPatch) -> None:
    """Empty build id should map to deterministic fallback epoch token."""
    monkeypatch.setattr(state.settings, "AILEVATE_CUSTOMER_BUILD_ID", "   ")
    assert state._build_epoch() == "unknown-build"


def test_status_keys_include_epoch(monkeypatch: pytest.MonkeyPatch) -> None:
    """Bootstrap/elastic keys should include rollout epoch segment."""
    monkeypatch.setattr(state.settings, "AILEVATE_CUSTOMER_BUILD_ID", "b-42")
    monkeypatch.setattr(state, "get_key_builder", lambda: _FakeKeyBuilder())
    assert state._bootstrap_ready_key() == "startup:bootstrap:b-42:ready"
    assert state._bootstrap_status_key() == "startup:bootstrap:b-42:status"
    assert (
        state._bootstrap_in_progress_lease_key()
        == "startup:bootstrap:b-42:in_progress_lease"
    )
    assert state._elastic_ready_key() == "startup:elastic:b-42:ready"
    assert state._elastic_status_key() == "startup:elastic:b-42:status"


@pytest.mark.asyncio
async def test_bootstrap_ready_markers(fake_redis: _FakeRedis) -> None:
    """Ready marker should be set and removed via Redis helper functions."""
    await state.mark_bootstrap_ready()
    assert await state.is_bootstrap_ready() is True
    await state.mark_bootstrap_not_ready()
    assert await state.is_bootstrap_ready() is False


@pytest.mark.asyncio
async def test_bootstrap_status_lifecycle(fake_redis: _FakeRedis) -> None:
    """Bootstrap status transitions should persist and read back correctly."""
    await state.set_status_not_started_if_unset()
    assert await state.get_bootstrap_status() == "not_started"
    assert await state.get_bootstrap_error() is None

    await state.set_status_in_progress()
    assert await state.get_bootstrap_status() == "in_progress"
    assert state._bootstrap_in_progress_lease_key() in fake_redis.store

    await state.set_status_error("boom")
    assert await state.get_bootstrap_status() == "error"
    assert await state.get_bootstrap_error() == "boom"
    assert state._bootstrap_in_progress_lease_key() not in fake_redis.store

    await state.set_status_complete()
    assert await state.get_bootstrap_status() == "complete"
    assert await state.get_bootstrap_error() is None


@pytest.mark.asyncio
async def test_set_status_not_started_overwrites_existing_error(
    fake_redis: _FakeRedis,
) -> None:
    """Hard reset helper should clear stale error status from previous runs."""
    await state.set_status_error("stale")
    assert await state.get_bootstrap_status() == "error"
    assert await state.get_bootstrap_error() == "stale"

    await state.set_status_not_started()
    assert await state.get_bootstrap_status() == "not_started"
    assert await state.get_bootstrap_error() is None


@pytest.mark.asyncio
async def test_in_progress_without_lease_is_treated_as_not_started(
    fake_redis: _FakeRedis,
) -> None:
    """Stale in-progress state without lease should fail open to not_started."""
    fake_redis.store[state._bootstrap_status_key()] = state._status_payload(
        "in_progress", None
    )
    assert await state.get_bootstrap_status() == "not_started"


@pytest.mark.asyncio
async def test_status_defaults_on_invalid_payload(fake_redis: _FakeRedis) -> None:
    """Invalid stored status payload should fall back to not_started."""
    key = state._bootstrap_status_key()
    fake_redis.store[key] = json.dumps({"status": "invalid", "error": 123})
    assert await state.get_bootstrap_status() == "not_started"
    assert await state.get_bootstrap_error() is None


@pytest.mark.asyncio
async def test_status_defaults_on_read_exception(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Status reads should fail open when Redis raises."""

    class _ErrRedis:
        async def get(self, _key: str) -> None:
            raise RuntimeError("down")

    monkeypatch.setattr(state, "get_redis_client", lambda: _ErrRedis())
    monkeypatch.setattr(state, "get_key_builder", lambda: _FakeKeyBuilder())
    assert await state.get_bootstrap_status() == "not_started"
    assert await state.get_bootstrap_error() is None


@pytest.mark.asyncio
async def test_is_ready_returns_false_on_exception(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Readiness checks should return False if Redis is unavailable."""

    class _ErrRedis:
        async def exists(self, _key: str) -> int:
            raise RuntimeError("down")

    monkeypatch.setattr(state, "get_redis_client", lambda: _ErrRedis())
    monkeypatch.setattr(state, "get_key_builder", lambda: _FakeKeyBuilder())
    assert await state.is_bootstrap_ready() is False
    assert await state.is_elastic_ready() is False


@pytest.mark.asyncio
async def test_elastic_status_lifecycle(fake_redis: _FakeRedis) -> None:
    """Elastic status and ready markers should roundtrip via Redis helpers."""
    await state.set_elastic_status_not_started_if_unset()
    assert await state.get_elastic_status() == "not_started"
    assert await state.get_elastic_error() is None

    await state.set_elastic_status_in_progress()
    assert await state.get_elastic_status() == "in_progress"

    await state.set_elastic_status_error("bad")
    assert await state.get_elastic_status() == "error"
    assert await state.get_elastic_error() == "bad"

    await state.set_elastic_status_complete()
    assert await state.get_elastic_status() == "complete"
    assert await state.get_elastic_error() is None

    await state.mark_elastic_ready()
    assert await state.is_elastic_ready() is True


@pytest.mark.asyncio
async def test_cleanup_old_startup_keys_keeps_current_epoch(
    fake_redis: _FakeRedis, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Cleanup should remove stale startup keys and preserve current build keys."""
    monkeypatch.setattr(state.settings, "AILEVATE_CUSTOMER_BUILD_ID", "new-build")

    current = {
        "startup:bootstrap:new-build:ready": "1",
        "startup:bootstrap:new-build:status": state._status_payload("complete"),
        "startup:bootstrap:new-build:in_progress_lease": "1",
        "startup:elastic:new-build:ready": "1",
        "startup:elastic:new-build:status": state._status_payload("complete"),
    }
    stale = {
        "startup:bootstrap:old-build:ready": "1",
        "startup:bootstrap:old-build:status": state._status_payload("error", "x"),
        "startup:bootstrap:old-build:in_progress_lease": "1",
        "startup:elastic:old-build:ready": "1",
        "startup:elastic:old-build:status": state._status_payload("error", "x"),
    }
    fake_redis.store.update(current)
    fake_redis.store.update(stale)

    deleted = await state.cleanup_old_startup_keys(scan_count=2)

    assert deleted == 5
    for key in current:
        assert key in fake_redis.store
    for key in stale:
        assert key not in fake_redis.store


@pytest.mark.asyncio
async def test_cleanup_old_startup_keys_noop_when_runtime_uninitialized(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Cleanup should fail-open when Redis runtime is not initialized."""

    def _raise_runtime_error():
        raise RuntimeError("Redis runtime not initialized")

    monkeypatch.setattr(state, "get_redis_client", _raise_runtime_error)
    monkeypatch.setattr(state, "get_key_builder", _raise_runtime_error)

    deleted = await state.cleanup_old_startup_keys()
    assert deleted == 0


@pytest.mark.asyncio
async def test_reset_stale_bootstrap_in_progress_resets_when_lock_is_free(
    fake_redis: _FakeRedis, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Stale in-progress bootstrap status should be reset when lock is free."""
    await state.set_status_in_progress()
    assert await state.get_bootstrap_status() == "in_progress"

    handle = _FakeLockHandle()

    class _FakeLockManager:
        async def acquire(
            self, _name: str, ttl_s: int = 5, blocking: bool = False
        ) -> _FakeLockHandle:
            assert ttl_s == 5
            assert blocking is False
            return handle

    monkeypatch.setattr(state, "get_lock_manager", lambda: _FakeLockManager())

    changed = await state.reset_stale_bootstrap_in_progress()

    assert changed is True
    assert handle.released is True
    assert await state.get_bootstrap_status() == "not_started"


@pytest.mark.asyncio
async def test_reset_stale_bootstrap_in_progress_noop_when_lock_is_held(
    fake_redis: _FakeRedis, monkeypatch: pytest.MonkeyPatch
) -> None:
    """In-progress status should remain when bootstrap lock is currently held."""
    await state.set_status_in_progress()
    assert await state.get_bootstrap_status() == "in_progress"

    class _FakeLockManager:
        async def acquire(self, _name: str, ttl_s: int = 5, blocking: bool = False):
            assert ttl_s == 5
            assert blocking is False
            return None

    monkeypatch.setattr(state, "get_lock_manager", lambda: _FakeLockManager())

    changed = await state.reset_stale_bootstrap_in_progress()

    assert changed is False
    assert await state.get_bootstrap_status() == "in_progress"


@pytest.mark.asyncio
async def test_cleanup_nonexpiring_bootstrap_run_lock_deletes_pathological_key(
    fake_redis: _FakeRedis, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Non-expiring bootstrap lock key should be deleted at startup."""
    monkeypatch.setattr(state.settings, "SERVICE_NAME", "service-ai-data")
    key = state._bootstrap_run_lock_key()
    fake_redis.store[key] = "token"
    fake_redis.pttl_values[key] = -1

    deleted = await state.cleanup_nonexpiring_bootstrap_run_lock()

    assert deleted is True
    assert key not in fake_redis.store


@pytest.mark.asyncio
async def test_cleanup_nonexpiring_bootstrap_run_lock_noop_for_expiring_key(
    fake_redis: _FakeRedis, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Lock key with positive TTL should be preserved."""
    monkeypatch.setattr(state.settings, "SERVICE_NAME", "service-ai-data")
    key = state._bootstrap_run_lock_key()
    fake_redis.store[key] = "token"
    fake_redis.pttl_values[key] = 15000

    deleted = await state.cleanup_nonexpiring_bootstrap_run_lock()

    assert deleted is False
    assert key in fake_redis.store


@pytest.mark.asyncio
async def test_cleanup_nonexpiring_bootstrap_run_lock_noop_when_missing(
    fake_redis: _FakeRedis, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Missing lock key should not be treated as pathological."""
    monkeypatch.setattr(state.settings, "SERVICE_NAME", "service-ai-data")

    deleted = await state.cleanup_nonexpiring_bootstrap_run_lock()

    assert deleted is False


@pytest.mark.asyncio
async def test_reset_stale_bootstrap_in_progress_noop_when_probe_unknown(
    fake_redis: _FakeRedis, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Unknown lock probe should keep in-progress state unchanged."""
    await state.set_status_in_progress()

    monkeypatch.setattr(
        state, "probe_bootstrap_lock_state", AsyncMock(return_value="unknown")
    )

    changed = await state.reset_stale_bootstrap_in_progress()
    assert changed is False
    assert await state.get_bootstrap_status() == "in_progress"


@pytest.mark.asyncio
async def test_cleanup_nonexpiring_bootstrap_run_lock_noop_when_runtime_uninitialized(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Runtime initialization errors should fail open for lock cleanup."""

    def _raise_runtime():
        raise RuntimeError("Redis runtime not initialized")

    monkeypatch.setattr(state, "get_redis_client", _raise_runtime)
    assert await state.cleanup_nonexpiring_bootstrap_run_lock() is False


@pytest.mark.asyncio
async def test_cleanup_nonexpiring_bootstrap_run_lock_noop_on_pttl_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Unexpected Redis errors should fail open for lock cleanup."""

    class _ErrRedis:
        async def pttl(self, _key: str) -> int:
            raise ValueError("boom")

    monkeypatch.setattr(state, "get_redis_client", lambda: _ErrRedis())
    assert await state.cleanup_nonexpiring_bootstrap_run_lock() is False

"""Unit tests for Redis-backed bootstrap state helpers."""

from __future__ import annotations

import json

import pytest

import app.core.bootstrap_state as state


class _FakeKeyBuilder:
    def join(self, *parts: str) -> str:
        return ":".join(parts)


class _FakeRedis:
    def __init__(self) -> None:
        self.store: dict[str, str] = {}

    async def set(self, key: str, value: str, nx: bool = False) -> bool:
        if nx and key in self.store:
            return False
        self.store[key] = value
        return True

    async def delete(self, key: str) -> int:
        return 1 if self.store.pop(key, None) is not None else 0

    async def exists(self, key: str) -> int:
        return 1 if key in self.store else 0

    async def get(self, key: str) -> str | None:
        return self.store.get(key)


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

    await state.set_status_error("boom")
    assert await state.get_bootstrap_status() == "error"
    assert await state.get_bootstrap_error() == "boom"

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

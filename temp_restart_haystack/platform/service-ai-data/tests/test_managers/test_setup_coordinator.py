"""Unit tests for SetupCoordinator."""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi import HTTPException

import app.managers.setup_coordinator as sc_mod


@pytest.mark.asyncio
async def test_read_cluster_setup_state_uses_cached_state_on_redis_failure(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Redis outage should return stale last-known cluster setup state."""

    class _OkRedis:
        async def ping(self) -> bool:
            return True

    monkeypatch.setattr(sc_mod, "get_redis_client", lambda: _OkRedis())
    monkeypatch.setattr(sc_mod, "is_elastic_ready", AsyncMock(return_value=True))
    monkeypatch.setattr(
        sc_mod, "get_elastic_status", AsyncMock(return_value="complete")
    )
    monkeypatch.setattr(sc_mod, "get_elastic_error", AsyncMock(return_value=None))
    monkeypatch.setattr(sc_mod, "is_bootstrap_ready", AsyncMock(return_value=True))
    monkeypatch.setattr(
        sc_mod, "get_bootstrap_status", AsyncMock(return_value="complete")
    )
    monkeypatch.setattr(sc_mod, "get_bootstrap_error", AsyncMock(return_value=None))

    coord = sc_mod.SetupCoordinator()
    fresh = await coord.read_cluster_setup_state()
    assert fresh.stale is False
    assert fresh.bootstrap_status == "complete"

    class _DownRedis:
        async def ping(self) -> bool:
            raise RuntimeError("down")

    monkeypatch.setattr(sc_mod, "get_redis_client", lambda: _DownRedis())
    stale = await coord.read_cluster_setup_state()
    assert stale.stale is True
    assert stale.bootstrap_status == "complete"


@pytest.mark.asyncio
async def test_read_cluster_setup_state_defaults_when_no_cache(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """No cache + Redis failure should return stale not-started defaults."""

    class _DownRedis:
        async def ping(self) -> bool:
            raise RuntimeError("down")

    monkeypatch.setattr(sc_mod, "get_redis_client", lambda: _DownRedis())
    coord = sc_mod.SetupCoordinator()
    state = await coord.read_cluster_setup_state()
    assert state.stale is True
    assert state.bootstrap_status == "not_started"
    assert state.elastic_status == "not_started"


@pytest.mark.asyncio
async def test_ensure_bootstrap_started_if_needed_branches(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Skip when ready; otherwise rely on lock-confirmed trigger result."""
    coord = sc_mod.SetupCoordinator()

    def factory():
        return None

    monkeypatch.setattr(sc_mod, "is_bootstrap_ready", AsyncMock(return_value=True))
    trigger = AsyncMock(return_value=True)
    monkeypatch.setattr(sc_mod.bootstrap, "trigger_lock_confirmed", trigger)
    assert await coord.ensure_bootstrap_started_if_needed(factory) is False
    trigger.assert_not_awaited()

    monkeypatch.setattr(sc_mod, "is_bootstrap_ready", AsyncMock(return_value=False))
    trigger = AsyncMock(return_value=False)
    monkeypatch.setattr(sc_mod.bootstrap, "trigger_lock_confirmed", trigger)
    assert await coord.ensure_bootstrap_started_if_needed(factory) is False
    trigger.assert_awaited_once()

    trigger = AsyncMock(return_value=True)
    monkeypatch.setattr(sc_mod.bootstrap, "trigger_lock_confirmed", trigger)
    assert await coord.ensure_bootstrap_started_if_needed(factory) is True
    trigger.assert_awaited_once()


@pytest.mark.asyncio
async def test_build_startup_manager_uses_ecm_client(monkeypatch: pytest.MonkeyPatch):
    """build_startup_manager should wire ECM client into ElasticService."""
    coord = sc_mod.SetupCoordinator()
    sentinel_client = object()
    monkeypatch.setattr(sc_mod, "ecm", SimpleNamespace(client=sentinel_client))
    monkeypatch.setattr(sc_mod, "get_resource_root_dir", lambda: SimpleNamespace())

    captured = {}

    class _FakeElasticService:
        def __init__(self, client):
            captured["client"] = client

    class _FakeStartupManager:
        def __init__(self, service, resources_root):
            captured["service"] = service
            captured["root"] = resources_root

    monkeypatch.setattr(sc_mod, "ElasticService", _FakeElasticService)
    monkeypatch.setattr(sc_mod, "StartupManager", _FakeStartupManager)

    sm = coord.build_startup_manager()
    assert isinstance(sm, _FakeStartupManager)
    assert captured["client"] is sentinel_client


class _NoopAsyncLock:
    def __init__(self, *args, **kwargs) -> None:
        pass

    async def __aenter__(self):
        return None

    async def __aexit__(self, exc_type, exc, tb):
        return False


class _RaiseLock:
    def __init__(self, *args, **kwargs) -> None:
        pass

    async def __aenter__(self):
        raise sc_mod.BootstrapLockNotAcquired("busy")

    async def __aexit__(self, exc_type, exc, tb):
        return False


@pytest.mark.asyncio
async def test_apply_config_lock_not_acquired_returns_409(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Distributed lock contention should map to HTTP 409."""
    coord = sc_mod.SetupCoordinator()
    monkeypatch.setattr(sc_mod, "RedisBootstrapLock", _RaiseLock)
    with pytest.raises(HTTPException) as exc:
        await coord.apply_config_and_schedule_bootstrap(SimpleNamespace(config={}))
    assert exc.value.status_code == 409


@pytest.mark.asyncio
async def test_apply_config_mark_not_ready_failure_returns_500(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Failure preparing bootstrap gate should map to HTTP 500."""
    coord = sc_mod.SetupCoordinator()
    monkeypatch.setattr(sc_mod, "RedisBootstrapLock", _NoopAsyncLock)
    monkeypatch.setattr(sc_mod, "is_bootstrap_ready", AsyncMock(return_value=False))
    monkeypatch.setattr(
        sc_mod, "mark_bootstrap_not_ready", AsyncMock(side_effect=RuntimeError("x"))
    )
    with pytest.raises(HTTPException) as exc:
        await coord.apply_config_and_schedule_bootstrap(SimpleNamespace(config={}))
    assert exc.value.status_code == 500
    assert "prepare bootstrap gating" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_apply_config_apply_failure_restore_failure_still_returns_400(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Apply failure should return 400 even when ready-restore also fails."""
    coord = sc_mod.SetupCoordinator()
    monkeypatch.setattr(sc_mod, "RedisBootstrapLock", _NoopAsyncLock)
    monkeypatch.setattr(sc_mod, "is_bootstrap_ready", AsyncMock(return_value=True))
    monkeypatch.setattr(
        sc_mod, "mark_bootstrap_not_ready", AsyncMock(return_value=None)
    )
    monkeypatch.setattr(
        sc_mod.ecm, "apply_connection", AsyncMock(side_effect=RuntimeError("bad cfg"))
    )
    monkeypatch.setattr(
        sc_mod, "mark_bootstrap_ready", AsyncMock(side_effect=RuntimeError("restore"))
    )

    with pytest.raises(HTTPException) as exc:
        await coord.apply_config_and_schedule_bootstrap(SimpleNamespace(config={}))
    assert exc.value.status_code == 400


@pytest.mark.asyncio
async def test_apply_config_persist_failure_returns_500(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """AKV persistence failures should map to HTTP 500."""
    coord = sc_mod.SetupCoordinator()
    monkeypatch.setattr(sc_mod, "RedisBootstrapLock", _NoopAsyncLock)
    monkeypatch.setattr(sc_mod, "is_bootstrap_ready", AsyncMock(return_value=False))
    monkeypatch.setattr(
        sc_mod, "mark_bootstrap_not_ready", AsyncMock(return_value=None)
    )
    monkeypatch.setattr(sc_mod.ecm, "apply_connection", AsyncMock(return_value=None))
    monkeypatch.setattr(
        sc_mod.ecm,
        "save_record_to_akv_async",
        AsyncMock(side_effect=RuntimeError("akv")),
    )

    with pytest.raises(HTTPException) as exc:
        await coord.apply_config_and_schedule_bootstrap(SimpleNamespace(config={}))
    assert exc.value.status_code == 500
    assert "persist" in str(exc.value.detail)


@pytest.mark.asyncio
async def test_apply_config_bootstrap_failure_returns_500(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Startup manager failures after successful apply/persist should map to 500."""
    coord = sc_mod.SetupCoordinator()
    monkeypatch.setattr(sc_mod, "RedisBootstrapLock", _NoopAsyncLock)
    monkeypatch.setattr(sc_mod, "is_bootstrap_ready", AsyncMock(return_value=False))
    monkeypatch.setattr(
        sc_mod, "mark_bootstrap_not_ready", AsyncMock(return_value=None)
    )
    monkeypatch.setattr(sc_mod.ecm, "apply_connection", AsyncMock(return_value=None))
    monkeypatch.setattr(
        sc_mod.ecm, "save_record_to_akv_async", AsyncMock(return_value=None)
    )

    class _FailSM:
        async def run(self):
            raise RuntimeError("bootstrap fail")

    monkeypatch.setattr(coord, "build_startup_manager", lambda: _FailSM())

    with pytest.raises(HTTPException) as exc:
        await coord.apply_config_and_schedule_bootstrap(SimpleNamespace(config={}))
    assert exc.value.status_code == 500

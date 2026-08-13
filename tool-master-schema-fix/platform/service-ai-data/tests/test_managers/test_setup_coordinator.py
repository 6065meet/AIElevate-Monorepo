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
async def test_ensure_bootstrap_started_if_needed_already_ready(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Skip immediately when bootstrap is already ready; never attempt trigger."""
    coord = sc_mod.SetupCoordinator()

    def factory():
        return None

    monkeypatch.setattr(sc_mod, "is_bootstrap_ready", AsyncMock(return_value=True))
    trigger = AsyncMock(return_value=True)
    monkeypatch.setattr(sc_mod.bootstrap, "trigger_lock_confirmed", trigger)
    assert await coord.ensure_bootstrap_started_if_needed(factory) is False
    trigger.assert_not_awaited()


@pytest.mark.asyncio
async def test_ensure_bootstrap_started_if_needed_wins_lock(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Return True immediately when this pod wins the lock on the first attempt."""
    coord = sc_mod.SetupCoordinator()

    def factory():
        return None

    monkeypatch.setattr(sc_mod, "is_bootstrap_ready", AsyncMock(return_value=False))
    trigger = AsyncMock(return_value=True)
    monkeypatch.setattr(sc_mod.bootstrap, "trigger_lock_confirmed", trigger)
    assert await coord.ensure_bootstrap_started_if_needed(factory) is True
    trigger.assert_awaited_once()


@pytest.mark.asyncio
async def test_ensure_bootstrap_started_if_needed_retries_until_other_pod_finishes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Retry when lock is held; stop when another pod sets bootstrap_ready."""
    coord = sc_mod.SetupCoordinator()

    def factory():
        return None

    # Suppress the sleep so the test doesn't actually wait
    monkeypatch.setattr(sc_mod, "_BOOTSTRAP_RETRY_INTERVAL_S", 0)
    # First call: not ready; second call (after retry sleep): ready
    monkeypatch.setattr(
        sc_mod, "is_bootstrap_ready", AsyncMock(side_effect=[False, True])
    )
    trigger = AsyncMock(return_value=False)
    monkeypatch.setattr(sc_mod.bootstrap, "trigger_lock_confirmed", trigger)
    assert await coord.ensure_bootstrap_started_if_needed(factory) is False
    trigger.assert_awaited_once()


@pytest.mark.asyncio
async def test_ensure_bootstrap_started_if_needed_retries_until_lock_free(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Retry when lock is held; take over when lock-holder crashes and lock expires."""
    coord = sc_mod.SetupCoordinator()

    def factory():
        return None

    monkeypatch.setattr(sc_mod, "_BOOTSTRAP_RETRY_INTERVAL_S", 0)
    monkeypatch.setattr(sc_mod, "is_bootstrap_ready", AsyncMock(return_value=False))
    # First attempt: lock held; second attempt: lock free, this pod wins
    trigger = AsyncMock(side_effect=[False, True])
    monkeypatch.setattr(sc_mod.bootstrap, "trigger_lock_confirmed", trigger)
    assert await coord.ensure_bootstrap_started_if_needed(factory) is True
    assert trigger.await_count == 2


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


@pytest.mark.asyncio
async def test_run_reindex_checks_no_dynamic_dir(
    monkeypatch: pytest.MonkeyPatch, tmp_path
) -> None:
    """If dynamic dir doesn't exist, it should skip gracefully."""
    coord = sc_mod.SetupCoordinator()
    monkeypatch.setattr(sc_mod, "get_resource_root_dir", lambda: tmp_path)
    await coord.run_reindex_checks()


@pytest.mark.asyncio
async def test_run_reindex_checks_no_files(
    monkeypatch: pytest.MonkeyPatch, tmp_path
) -> None:
    """If dynamic dir exists but has no files, it should skip gracefully."""
    coord = sc_mod.SetupCoordinator()
    (tmp_path / "mappings" / "dynamic").mkdir(parents=True)
    monkeypatch.setattr(sc_mod, "get_resource_root_dir", lambda: tmp_path)
    await coord.run_reindex_checks()


@pytest.mark.asyncio
async def test_run_reindex_checks_success(
    monkeypatch: pytest.MonkeyPatch, tmp_path
) -> None:
    """If dynamic files exist, it should run ReindexManager for each."""
    coord = sc_mod.SetupCoordinator()
    dyn_dir = tmp_path / "mappings" / "dynamic"
    dyn_dir.mkdir(parents=True)
    (dyn_dir / "test1.json").touch()
    (dyn_dir / "test2.json").touch()

    monkeypatch.setattr(sc_mod, "get_resource_root_dir", lambda: tmp_path)
    monkeypatch.setattr(sc_mod, "ecm", SimpleNamespace(client=object()))
    monkeypatch.setattr(sc_mod, "ElasticService", lambda client: object())

    captured_indexes = []

    class _FakeReindexManager:
        def __init__(self, es, index_name, mappings_dir, environment):
            captured_indexes.append(index_name)

        async def run(self):
            pass

    monkeypatch.setattr(sc_mod, "ReindexManager", _FakeReindexManager)

    await coord.run_reindex_checks()
    assert captured_indexes == ["test1", "test2"]


@pytest.mark.asyncio
async def test_run_reindex_checks_exception_handled(
    monkeypatch: pytest.MonkeyPatch, tmp_path
) -> None:
    """Exceptions during reindex should be caught and logged, not raised."""
    coord = sc_mod.SetupCoordinator()
    dyn_dir = tmp_path / "mappings" / "dynamic"
    dyn_dir.mkdir(parents=True)
    (dyn_dir / "test_fail.json").touch()

    monkeypatch.setattr(sc_mod, "get_resource_root_dir", lambda: tmp_path)
    monkeypatch.setattr(sc_mod, "ecm", SimpleNamespace(client=object()))
    monkeypatch.setattr(sc_mod, "ElasticService", lambda client: object())

    class _FailReindexManager:
        def __init__(self, *args, **kwargs):
            pass

        async def run(self):
            raise RuntimeError("Test reindex failure")

    monkeypatch.setattr(sc_mod, "ReindexManager", _FailReindexManager)

    # Should not raise
    await coord.run_reindex_checks()


@pytest.mark.asyncio
async def test_drop_obsolete_indices_deletes_when_present(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A retired index listed in _OBSOLETE_INDICES is dropped on pod start."""
    es = SimpleNamespace(
        index_exists=AsyncMock(return_value=True),
        delete_index=AsyncMock(return_value={"acknowledged": True}),
    )
    monkeypatch.setattr(sc_mod, "ElasticService", lambda _client: es)
    monkeypatch.setattr(sc_mod, "ecm", SimpleNamespace(client=object()))

    coordinator = sc_mod.SetupCoordinator()
    monkeypatch.setattr(
        type(coordinator), "_OBSOLETE_INDICES", ("denial_code_backfill_state",)
    )

    await coordinator.drop_obsolete_indices()

    # Exact name only — this must never widen into a pattern that could reach a
    # live main_* index.
    es.delete_index.assert_awaited_once_with("denial_code_backfill_state")


@pytest.mark.asyncio
async def test_drop_obsolete_indices_is_a_no_op_once_gone(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The common case after the first deploy: nothing present, nothing deleted."""
    es = SimpleNamespace(
        index_exists=AsyncMock(return_value=False),
        delete_index=AsyncMock(),
    )
    monkeypatch.setattr(sc_mod, "ElasticService", lambda _client: es)
    monkeypatch.setattr(sc_mod, "ecm", SimpleNamespace(client=object()))

    coordinator = sc_mod.SetupCoordinator()
    monkeypatch.setattr(
        type(coordinator), "_OBSOLETE_INDICES", ("denial_code_backfill_state",)
    )

    await coordinator.drop_obsolete_indices()

    es.delete_index.assert_not_awaited()


@pytest.mark.asyncio
async def test_drop_obsolete_indices_never_fails_startup(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A cleanup failure is logged and swallowed — it must not break startup."""
    es = SimpleNamespace(
        index_exists=AsyncMock(side_effect=RuntimeError("elasticsearch down")),
        delete_index=AsyncMock(),
    )
    monkeypatch.setattr(sc_mod, "ElasticService", lambda _client: es)
    monkeypatch.setattr(sc_mod, "ecm", SimpleNamespace(client=object()))

    coordinator = sc_mod.SetupCoordinator()
    monkeypatch.setattr(
        type(coordinator), "_OBSOLETE_INDICES", ("denial_code_backfill_state",)
    )

    await coordinator.drop_obsolete_indices()

    es.delete_index.assert_not_awaited()

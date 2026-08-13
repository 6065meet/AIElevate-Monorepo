"""Tests for PostgreSQL setup coordinator orchestration."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException

import app.managers.setup_coordinator as coordinator_mod
from app.core.locks import BootstrapLockNotAcquired
from app.managers.setup_coordinator import SetupCoordinator
from app.models.postgres_setup import PostgresConfigInput, PostgresConfigRecord


def _record() -> PostgresConfigRecord:
    return PostgresConfigRecord(
        config=PostgresConfigInput(
            host="localhost",
            port=5432,
            user="relational_user",
            password="relational_password",
            database="postgres",
        )
    )


class _NoopRedisLock:
    def __init__(self, *args, **kwargs) -> None:
        """Accept RedisBootstrapLock-compatible constructor arguments."""

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb) -> None:
        return None


@pytest.mark.asyncio
async def test_apply_config_runs_connection_persist_and_bootstrap(monkeypatch):
    """Successful setup apply connects, persists secrets, and triggers bootstrap."""
    pcm = MagicMock()
    pcm.apply_connection = AsyncMock(return_value=None)
    pcm.save_record_to_akv_async = AsyncMock(return_value="v1")
    container = MagicMock(postgres_connection_manager=lambda: pcm)

    monkeypatch.setattr(coordinator_mod, "get_container", lambda: container)
    monkeypatch.setattr(
        coordinator_mod, "is_bootstrap_ready", AsyncMock(return_value=False)
    )
    monkeypatch.setattr(
        coordinator_mod, "mark_bootstrap_not_ready", AsyncMock(return_value=None)
    )
    monkeypatch.setattr(coordinator_mod, "RedisBootstrapLock", _NoopRedisLock)
    bootstrap_runner = AsyncMock(return_value=None)

    started = await SetupCoordinator().apply_config_and_run_bootstrap(
        _record(),
        bootstrap_runner,
    )

    assert started is True
    pcm.apply_connection.assert_awaited_once()
    pcm.save_record_to_akv_async.assert_awaited_once()
    bootstrap_runner.assert_awaited_once()


@pytest.mark.asyncio
async def test_apply_config_connection_failure_returns_400_and_restores_marker(
    monkeypatch,
):
    """Connection failure is a 400 and restores prior bootstrap readiness."""
    pcm = MagicMock()
    pcm.apply_connection = AsyncMock(side_effect=RuntimeError("bad config"))
    container = MagicMock(postgres_connection_manager=lambda: pcm)

    mark_ready = AsyncMock(return_value=None)
    monkeypatch.setattr(coordinator_mod, "get_container", lambda: container)
    monkeypatch.setattr(
        coordinator_mod, "is_bootstrap_ready", AsyncMock(return_value=True)
    )
    monkeypatch.setattr(
        coordinator_mod, "mark_bootstrap_not_ready", AsyncMock(return_value=None)
    )
    monkeypatch.setattr(coordinator_mod, "mark_bootstrap_ready", mark_ready)
    monkeypatch.setattr(coordinator_mod, "RedisBootstrapLock", _NoopRedisLock)

    with pytest.raises(HTTPException) as exc:
        await SetupCoordinator().apply_config_and_run_bootstrap(
            _record(),
            AsyncMock(),
        )

    assert exc.value.status_code == 400
    mark_ready.assert_awaited_once()


@pytest.mark.asyncio
async def test_apply_config_lock_contention_returns_409(monkeypatch):
    """Distributed config-apply lock contention is reported as a conflict."""

    class _BusyRedisLock:
        def __init__(self, *args, **kwargs) -> None:
            """Accept RedisBootstrapLock-compatible constructor arguments."""

        async def __aenter__(self):
            raise BootstrapLockNotAcquired("busy")

        async def __aexit__(self, exc_type, exc, tb) -> None:
            return None

    monkeypatch.setattr(coordinator_mod, "RedisBootstrapLock", _BusyRedisLock)

    with pytest.raises(HTTPException) as exc:
        await SetupCoordinator().apply_config_and_run_bootstrap(
            _record(),
            AsyncMock(),
        )

    assert exc.value.status_code == 409


@pytest.mark.asyncio
async def test_read_setup_state_returns_bootstrap_and_postgres_status(monkeypatch):
    """Setup state combines manager readiness with Redis bootstrap state."""
    pcm = MagicMock()
    pcm.is_ready.return_value = True
    pcm.last_error = None
    container = MagicMock(postgres_connection_manager=lambda: pcm)

    monkeypatch.setattr(coordinator_mod, "get_container", lambda: container)
    monkeypatch.setattr(
        coordinator_mod, "is_bootstrap_ready", AsyncMock(return_value=True)
    )
    monkeypatch.setattr(
        coordinator_mod,
        "get_bootstrap_status",
        AsyncMock(return_value={"status": "complete", "error": None}),
    )

    state = await SetupCoordinator().read_setup_state()

    assert state.postgres_connected is True
    assert state.bootstrap_ready is True
    assert state.bootstrap_status == "complete"

"""Tests for PostgreSQL connection manager setup behavior."""

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.managers.postgres_connection_manager import (
    PostgresConfig,
    PostgresConnectionManager,
)
from app.models.postgres_setup import PostgresConfigInput, PostgresConfigRecord


def _config() -> PostgresConfigInput:
    return PostgresConfigInput(
        host="localhost",
        port=5432,
        user="relational_user",
        password="relational_password",
        database="postgres",
    )


def test_save_record_to_akv_writes_postgres_secrets():
    """PostgreSQL setup config is persisted as individual AKV secrets."""
    akv = MagicMock()
    akv.set_secret.side_effect = ["v1", "v2", "v3", "v4", "v5"]
    manager = PostgresConnectionManager(akv)

    version = manager.save_record_to_akv(PostgresConfigRecord(config=_config()))

    assert "postgres-host:v1" in version
    assert "postgres-database:v5" in version
    akv.set_secret.assert_any_call("postgres-host", "localhost")
    akv.set_secret.assert_any_call("postgres-port", "5432")
    akv.set_secret.assert_any_call("postgres-user", "relational_user")
    akv.set_secret.assert_any_call("postgres-password", "relational_password")
    akv.set_secret.assert_any_call("postgres-database", "postgres")


@pytest.mark.asyncio
async def test_apply_connection_preserves_existing_engine_on_failed_ping(monkeypatch):
    """Failed config apply must not discard the previously working engine."""
    manager = PostgresConnectionManager(MagicMock())
    old_engine = MagicMock()
    old_session_factory = MagicMock()
    old_config = PostgresConfig(
        host="old-host",
        port=5432,
        user="old-user",
        database="old-db",
    )
    manager._engine = old_engine
    manager._session_factory = old_session_factory
    manager._config = old_config
    manager._ready.set()

    new_engine = MagicMock()
    new_engine.dispose = AsyncMock()
    monkeypatch.setattr(manager, "_build_engine", lambda config: new_engine)
    manager._test_ping = AsyncMock(return_value=False)
    manager._last_error = "RuntimeError: bad config"

    with pytest.raises(RuntimeError):
        await manager.apply_connection(_config())

    assert manager._engine is old_engine
    assert manager._session_factory is old_session_factory
    assert manager.config is old_config
    assert manager.is_ready() is True
    new_engine.dispose.assert_awaited_once()


@pytest.mark.asyncio
async def test_initialize_retry_replaces_failed_engine_without_leaking(monkeypatch):
    """Startup retries dispose the previous failed engine."""
    manager = PostgresConnectionManager(MagicMock())
    manager.load_config_from_akv = MagicMock(return_value=_config())
    first_engine = MagicMock()
    first_engine.dispose = AsyncMock()
    second_engine = MagicMock()
    second_engine.dispose = AsyncMock()
    engines = iter([first_engine, second_engine])
    monkeypatch.setattr(manager, "_build_engine", lambda config: next(engines))
    manager._test_ping = AsyncMock(return_value=False)

    assert await manager.initialize() is False
    assert manager._engine is first_engine

    assert await manager.initialize() is False
    assert manager._engine is second_engine
    first_engine.dispose.assert_awaited_once()
    second_engine.dispose.assert_not_awaited()

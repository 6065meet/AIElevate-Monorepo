"""Coverage tests for PostgreSQL connection manager internals."""

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.managers.postgres_connection_manager import (
    PostgresConfig,
    PostgresConnectionManager,
)
from app.models.postgres_setup import PostgresConfigInput, PostgresConfigRecord


class _FakeSecret:
    """Simple fake AKV secret with a value attribute."""

    def __init__(self, value: str) -> None:
        self.value = value


@pytest.fixture
def mock_akv():
    """Return a mock AKV service."""
    return MagicMock()


@pytest.fixture
def manager(mock_akv):
    """Return a PostgresConnectionManager with a mock AKV service."""
    return PostgresConnectionManager(mock_akv)


@pytest.mark.asyncio
async def test_wait_ready(manager):
    """wait_ready returns once the ready event is set."""
    manager._ready.set()
    await manager.wait_ready()


@pytest.mark.asyncio
async def test_is_ready(manager):
    """is_ready reflects the ready event state."""
    assert not manager.is_ready()
    manager._ready.set()
    assert manager.is_ready()


@pytest.mark.asyncio
async def test_last_error(manager):
    """last_error exposes the last stored error."""
    manager._last_error = "test error"
    assert manager.last_error == "test error"


@pytest.mark.asyncio
async def test_config_property(manager):
    """Config exposes the resolved connection config."""
    assert manager.config is None
    manager._config = PostgresConfig(
        host="h",
        port=1,
        user="u",
        database="d",
    )
    assert manager.config.host == "h"


@pytest.mark.asyncio
async def test_mark_unhealthy(manager):
    """mark_unhealthy clears readiness and stores the error."""
    manager._ready.set()
    manager.mark_unhealthy("db down")
    assert not manager.is_ready()
    assert manager.last_error == "db down"


@pytest.mark.asyncio
async def test_engine_not_initialized_raises(manager):
    """Engine raises when no engine is initialized."""
    with pytest.raises(RuntimeError):
        _ = manager.engine


@pytest.mark.asyncio
async def test_session_factory_not_initialized_raises(manager):
    """session_factory raises when no factory is initialized."""
    with pytest.raises(RuntimeError):
        _ = manager.session_factory


@pytest.mark.asyncio
async def test_load_config_from_akv_success(manager, mock_akv):
    """load_config_from_akv resolves secrets into a config input."""
    mock_akv.get_secret.side_effect = [
        _FakeSecret("db"),
        _FakeSecret("host"),
        _FakeSecret("1234"),
        _FakeSecret("user"),
        _FakeSecret("pass"),
    ]

    config = manager.load_config_from_akv()

    assert isinstance(config, PostgresConfigInput)
    assert config.host == "host"
    assert config.port == 1234


@pytest.mark.asyncio
async def test_load_config_from_akv_empty(manager, mock_akv):
    """load_config_from_akv raises when a secret is missing."""
    mock_akv.get_secret.return_value = _FakeSecret("")

    with pytest.raises(ValueError):
        manager.load_config_from_akv()


@pytest.mark.asyncio
async def test_initialize_success(manager):
    """Initialize returns True when config applies successfully."""
    manager._do_initialize = AsyncMock(return_value=True)

    assert await manager.initialize() is True


@pytest.mark.asyncio
async def test_initialize_failure(manager):
    """Initialize returns False when config application fails."""
    manager._do_initialize = AsyncMock(return_value=False)

    assert await manager.initialize() is False


@pytest.mark.asyncio
async def test_apply_connection_success(manager):
    """apply_connection succeeds when ping succeeds."""
    config = PostgresConfigInput(
        host="h",
        port=1,
        user="u",
        password="p",
        database="d",
    )
    manager._apply_config = AsyncMock(return_value=True)

    await manager.apply_connection(config)

    manager._apply_config.assert_awaited_once()


@pytest.mark.asyncio
async def test_apply_connection_failure(manager):
    """apply_connection raises when ping fails."""
    config = PostgresConfigInput(
        host="h",
        port=1,
        user="u",
        password="p",
        database="d",
    )
    manager._apply_config = AsyncMock(return_value=False)

    with pytest.raises(RuntimeError):
        await manager.apply_connection(config)


@pytest.mark.asyncio
async def test_test_connection(manager):
    """test_connection builds an engine and runs a SELECT 1."""
    config = PostgresConfigInput(
        host="h",
        port=1,
        user="u",
        password="p",
        database="d",
    )
    mock_engine = AsyncMock()
    mock_engine.dispose = AsyncMock()
    mock_conn = AsyncMock()
    mock_conn.run_sync = AsyncMock()
    mock_engine.begin = MagicMock(return_value=AsyncMock())
    mock_engine.begin.return_value.__aenter__ = AsyncMock(return_value=mock_conn)
    mock_engine.begin.return_value.__aexit__ = AsyncMock(return_value=None)
    manager._build_engine = MagicMock(return_value=mock_engine)

    result = await manager.test_connection(config)

    assert result is True
    mock_engine.dispose.assert_awaited_once()


@pytest.mark.asyncio
async def test_try_connect_already_ready(manager):
    """try_connect short-circuits when already ready."""
    manager._ready.set()

    assert await manager.try_connect() is True


@pytest.mark.asyncio
async def test_try_connect_no_engine(manager):
    """try_connect initializes when no engine exists."""
    manager._do_initialize = AsyncMock(return_value=True)

    assert await manager.try_connect() is True


@pytest.mark.asyncio
async def test_check_connection(manager):
    """check_connection pings the active engine."""
    manager._engine = AsyncMock()
    manager._test_ping = AsyncMock(return_value=True)

    assert await manager.check_connection() is True


@pytest.mark.asyncio
async def test_test_ping_exception(manager):
    """_test_ping clears readiness and stores the error on failure."""
    mock_engine = AsyncMock()
    mock_engine.begin = MagicMock(side_effect=Exception("boom"))
    manager._engine = mock_engine

    assert await manager._test_ping() is False
    assert not manager.is_ready()
    assert "boom" in manager.last_error


@pytest.mark.asyncio
async def test_save_record_to_akv_async(manager, mock_akv):
    """save_record_to_akv_async delegates to the sync helper."""
    mock_akv.set_secret.side_effect = ["v1", "v2", "v3", "v4", "v5"]
    record = PostgresConfigRecord(
        config=PostgresConfigInput(
            host="h",
            port=1,
            user="u",
            password="p",
            database="d",
        )
    )

    result = await manager.save_record_to_akv_async(record)

    assert "postgres-host:v1" in result


@pytest.mark.asyncio
async def test_close(manager, mock_akv):
    """Close disposes the engine and clears readiness."""
    mock_akv.aclose = AsyncMock()
    engine = AsyncMock()
    engine.dispose = AsyncMock()
    manager._engine = engine
    manager._ready.set()

    await manager.close()

    assert manager._engine is None
    assert not manager.is_ready()
    engine.dispose.assert_awaited_once()
    mock_akv.aclose.assert_awaited_once()


@pytest.mark.asyncio
async def test_close_akv_aclose_silences_errors(manager, mock_akv):
    """Close continues even if aclose raises."""
    mock_akv.aclose = AsyncMock(side_effect=Exception("akv close error"))
    engine = AsyncMock()
    engine.dispose = AsyncMock()
    manager._engine = engine
    manager._ready.set()

    await manager.close()

    assert manager._engine is None
    engine.dispose.assert_awaited_once()
    mock_akv.aclose.assert_awaited_once()

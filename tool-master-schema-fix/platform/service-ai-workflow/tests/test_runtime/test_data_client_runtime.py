"""Tests for DataServiceClient singleton runtime lifecycle."""

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.runtime import data_client_runtime as runtime


@pytest.fixture(autouse=True)
def reset_runtime_state():
    """Reset the module-level singleton between tests."""
    runtime._client = None
    runtime._relational_client = None
    yield
    runtime._client = None
    runtime._relational_client = None


# ── init_data_client ───────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_init_data_client_creates_singleton(monkeypatch):
    """init_data_client should instantiate a DataServiceClient."""
    mock_cls = MagicMock(return_value=MagicMock())
    monkeypatch.setattr(runtime, "DataServiceClient", mock_cls)

    await runtime.init_data_client()

    mock_cls.assert_called_once()
    assert runtime._client is mock_cls.return_value


@pytest.mark.asyncio
async def test_init_data_client_is_idempotent(monkeypatch):
    """Calling init_data_client twice should not replace the existing instance."""
    mock_cls = MagicMock(return_value=MagicMock())
    monkeypatch.setattr(runtime, "DataServiceClient", mock_cls)

    await runtime.init_data_client()
    first = runtime._client

    await runtime.init_data_client()

    assert runtime._client is first
    mock_cls.assert_called_once()


# ── close_data_client ──────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_close_data_client_closes_and_clears_singleton(monkeypatch):
    """close_data_client should call close() and set _client to None."""
    mock_client = AsyncMock()
    runtime._client = mock_client

    await runtime.close_data_client()

    mock_client.close.assert_awaited_once()
    assert runtime._client is None


@pytest.mark.asyncio
async def test_close_data_client_is_noop_when_not_initialized():
    """close_data_client should not raise when called before init."""
    assert runtime._client is None
    await runtime.close_data_client()  # should not raise


# ── get_data_client_instance ───────────────────────────────────────────────────


def test_get_data_client_instance_returns_singleton():
    """get_data_client_instance should return the initialized singleton."""
    mock_client = MagicMock()
    runtime._client = mock_client

    result = runtime.get_data_client_instance()

    assert result is mock_client


def test_get_data_client_instance_raises_when_uninitialized():
    """get_data_client_instance should raise RuntimeError before init."""
    assert runtime._client is None

    with pytest.raises(RuntimeError, match="call init_data_client"):
        runtime.get_data_client_instance()


# ── round-trip ─────────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_full_lifecycle(monkeypatch):
    """Init → get → close should follow the expected singleton lifecycle."""
    mock_client = AsyncMock()
    monkeypatch.setattr(
        runtime, "DataServiceClient", MagicMock(return_value=mock_client)
    )

    await runtime.init_data_client()
    assert runtime.get_data_client_instance() is mock_client

    await runtime.close_data_client()
    assert runtime._client is None

    with pytest.raises(RuntimeError):
        runtime.get_data_client_instance()


@pytest.mark.asyncio
async def test_relational_data_client_lifecycle(monkeypatch):
    """Relational client singleton follows the same lifecycle."""
    mock_client = AsyncMock()
    mock_cls = MagicMock(return_value=mock_client)
    monkeypatch.setattr(runtime, "RelationalDataServiceClient", mock_cls)

    await runtime.init_relational_data_client()
    await runtime.init_relational_data_client()

    assert runtime.get_relational_data_client_instance() is mock_client
    mock_cls.assert_called_once()

    await runtime.close_relational_data_client()
    mock_client.close.assert_awaited_once()
    assert runtime._relational_client is None

    with pytest.raises(RuntimeError, match="init_relational_data_client"):
        runtime.get_relational_data_client_instance()


@pytest.mark.asyncio
async def test_close_relational_data_client_is_noop_when_not_initialized():
    """close_relational_data_client should not raise before init."""
    assert runtime._relational_client is None

    await runtime.close_relational_data_client()

    assert runtime._relational_client is None

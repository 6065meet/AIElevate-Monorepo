"""Tests for FastAPI dependency helpers."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException
from library_ai_data_client.data_service_client import DataServiceUnavailable

from app.core import dependencies


def test_get_redis_client_returns_runtime_manager(monkeypatch):
    """Redis dependency should return runtime manager."""
    manager = MagicMock()
    monkeypatch.setattr(
        dependencies,
        "get_redis_manager",
        MagicMock(return_value=manager),
    )
    assert dependencies.get_redis_client() is manager


def test_get_redis_client_raises_503_when_runtime_uninitialized(monkeypatch):
    """Redis dependency should raise 503 when runtime is unavailable."""
    monkeypatch.setattr(
        dependencies,
        "get_redis_manager",
        MagicMock(side_effect=RuntimeError("not initialized")),
    )

    with pytest.raises(HTTPException) as exc:
        dependencies.get_redis_client()

    assert exc.value.status_code == 503
    assert exc.value.detail == "Redis client is not available"


@pytest.mark.asyncio
async def test_get_data_client_yields_singleton(monkeypatch):
    """Data client dependency should yield the process-level singleton."""
    singleton = AsyncMock()
    monkeypatch.setattr(
        dependencies,
        "get_data_client_instance",
        MagicMock(return_value=singleton),
    )

    generator = dependencies.get_data_client()
    yielded = await anext(generator)

    assert yielded is singleton
    # Singleton must NOT be closed per-request — lifecycle belongs to lifespan.
    singleton.close.assert_not_called()


# ── require_data_service_ready ─────────────────────────────────────────────────

_READY_STATUS = {"elastic_connected": True, "bootstrap_status": "complete"}


def _mock_client(monkeypatch, setup_status=None, raises=None):
    client = AsyncMock()
    if raises:
        client.get_setup_status = AsyncMock(side_effect=raises)
    else:
        client.get_setup_status = AsyncMock(return_value=setup_status)
    monkeypatch.setattr(
        dependencies, "get_data_client_instance", MagicMock(return_value=client)
    )
    return client


def _mock_relational_flag(monkeypatch, enabled: bool) -> None:
    monkeypatch.setattr(
        dependencies,
        "use_relational_db",
        AsyncMock(return_value=enabled),
    )


def _mock_relational_client(monkeypatch, status=None, raises=None):
    client = AsyncMock()
    if raises:
        client.get_status = AsyncMock(side_effect=raises)
    else:
        client.get_status = AsyncMock(return_value=status)
    _mock_relational_flag(monkeypatch, True)
    monkeypatch.setattr(
        dependencies,
        "get_relational_data_client_instance",
        MagicMock(return_value=client),
    )
    return client


@pytest.mark.asyncio
async def test_require_data_service_ready_passes_when_ready(monkeypatch):
    """Should return without raising when data service is fully ready."""
    _mock_relational_flag(monkeypatch, False)
    _mock_client(monkeypatch, setup_status=_READY_STATUS)
    await dependencies.require_data_service_ready()  # no exception


@pytest.mark.asyncio
async def test_require_data_service_ready_raises_503_when_unreachable(monkeypatch):
    """Should raise HTTP 503 when data service cannot be reached."""
    _mock_relational_flag(monkeypatch, False)
    _mock_client(monkeypatch, raises=DataServiceUnavailable("conn error"))

    with pytest.raises(HTTPException) as exc:
        await dependencies.require_data_service_ready()

    assert exc.value.status_code == 503
    assert exc.value.detail == "Data service is unreachable"


@pytest.mark.asyncio
async def test_require_data_service_ready_raises_503_es_not_connected(monkeypatch):
    """Should raise HTTP 503 when Elasticsearch is not connected."""
    _mock_relational_flag(monkeypatch, False)
    _mock_client(
        monkeypatch,
        setup_status={"elastic_connected": False, "bootstrap_status": "complete"},
    )

    with pytest.raises(HTTPException) as exc:
        await dependencies.require_data_service_ready()

    assert exc.value.status_code == 503
    assert "Elasticsearch" in exc.value.detail


@pytest.mark.asyncio
async def test_require_data_service_ready_raises_503_bootstrap_incomplete(monkeypatch):
    """Should raise HTTP 503 when bootstrap is not complete."""
    _mock_relational_flag(monkeypatch, False)
    _mock_client(
        monkeypatch,
        setup_status={"elastic_connected": True, "bootstrap_status": "in_progress"},
    )

    with pytest.raises(HTTPException) as exc:
        await dependencies.require_data_service_ready()

    assert exc.value.status_code == 503
    assert "in_progress" in exc.value.detail


@pytest.mark.asyncio
async def test_require_data_service_ready_checks_on_every_request(monkeypatch):
    """Guard must call the data service on every request — no caching."""
    _mock_relational_flag(monkeypatch, False)
    client = _mock_client(monkeypatch, setup_status=_READY_STATUS)

    await dependencies.require_data_service_ready()
    await dependencies.require_data_service_ready()
    await dependencies.require_data_service_ready()

    assert client.get_setup_status.await_count == 3


@pytest.mark.asyncio
async def test_require_data_service_ready_relational_passes_when_ready(monkeypatch):
    """Relational mode accepts connected DB plus completed bootstrap."""
    client = _mock_relational_client(
        monkeypatch,
        status={"database": {"connected": True}, "bootstrap": {"completed": True}},
    )

    await dependencies.require_data_service_ready()

    client.get_status.assert_awaited_once()


@pytest.mark.asyncio
async def test_require_data_service_ready_relational_unreachable(monkeypatch):
    """Relational mode raises 503 when relational-data is unreachable."""
    _mock_relational_client(monkeypatch, raises=RuntimeError("down"))

    with pytest.raises(HTTPException) as exc:
        await dependencies.require_data_service_ready()

    assert exc.value.status_code == 503
    assert exc.value.detail == "Relational data service is unreachable"


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "status_payload",
    [
        {"database": {"connected": False}, "bootstrap": {"completed": True}},
        {
            "database": {"connected": True},
            "bootstrap": {"completed": False, "status": "in_progress"},
        },
    ],
)
async def test_require_data_service_ready_relational_not_ready(
    monkeypatch, status_payload
):
    """Relational mode raises 503 until DB and bootstrap are ready."""
    _mock_relational_client(monkeypatch, status=status_payload)

    with pytest.raises(HTTPException) as exc:
        await dependencies.require_data_service_ready()

    assert exc.value.status_code == 503
    assert "Relational data service bootstrap not complete" in exc.value.detail

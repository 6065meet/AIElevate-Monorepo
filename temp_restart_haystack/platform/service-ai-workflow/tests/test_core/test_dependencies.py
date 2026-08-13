"""Tests for FastAPI dependency helpers."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException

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
async def test_get_data_client_yields_and_closes(monkeypatch):
    """Data client dependency should close client after request lifecycle."""
    client = AsyncMock()
    monkeypatch.setattr(
        dependencies,
        "DataServiceClient",
        MagicMock(return_value=client),
    )

    generator = dependencies.get_data_client()
    yielded = await anext(generator)

    assert yielded is client
    await generator.aclose()
    client.close.assert_awaited_once()

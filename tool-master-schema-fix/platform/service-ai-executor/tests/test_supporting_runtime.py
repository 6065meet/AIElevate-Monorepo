from __future__ import annotations

from contextlib import contextmanager
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app import main_api
from app.api.v1.endpoints import metrics as metrics_endpoints
from app.runtime import redis_runtime


@contextmanager
def build_client(monkeypatch):
    monkeypatch.setattr(main_api, "init_app_runtime", AsyncMock())
    monkeypatch.setattr(main_api, "close_app_runtime", AsyncMock())
    with TestClient(main_api.app) as client:
        yield client


def test_health_endpoint(monkeypatch) -> None:
    with build_client(monkeypatch) as client:
        response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_metrics_endpoint(monkeypatch) -> None:
    monkeypatch.setattr(
        metrics_endpoints,
        "generate_latest",
        lambda: b"metric_name 1\n",
    )

    with build_client(monkeypatch) as client:
        response = client.get("/metrics")

    assert response.status_code == 200
    assert response.content == b"metric_name 1\n"
    assert response.headers["content-type"].startswith("text/plain")


@pytest.mark.asyncio
async def test_redis_runtime_init_and_builder_reuse(monkeypatch) -> None:
    manager = MagicMock()
    manager.ping = AsyncMock()
    manager.close = AsyncMock()
    constructor = MagicMock(return_value=manager)

    redis_runtime._manager = None  # noqa: SLF001
    redis_runtime._cache = None  # noqa: SLF001
    redis_runtime._locks = None  # noqa: SLF001
    redis_runtime._keys = None  # noqa: SLF001

    monkeypatch.setattr(redis_runtime, "RedisManager", constructor)

    await redis_runtime.init_redis_runtime()

    constructor.assert_called_once()
    manager.ping.assert_awaited_once()
    assert redis_runtime.get_redis_manager() is manager
    assert redis_runtime.get_redis_client() is manager.client
    assert redis_runtime.build_key_builder() is redis_runtime.get_key_builder()

    alternate = redis_runtime.build_key_builder("different-prefix")
    assert alternate is not redis_runtime.get_key_builder()

    await redis_runtime.close_redis_runtime()
    manager.close.assert_awaited_once()

"""Tests for lifespan wiring and upstream 429 feedback integration."""

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app


def test_lifespan_populates_throttle_state_before_first_request():
    """Throttle dependencies should be on app.state during startup."""
    with TestClient(app) as client:
        assert hasattr(client.app.state, "throttle_controller")
        assert hasattr(client.app.state, "throttle_limiter")
        assert hasattr(client.app.state, "http_client")


def test_lifespan_stop_cancels_recovery_task_cleanly():
    """Recovery background task should be cancelled and cleared on shutdown."""
    with TestClient(app) as client:
        controller = client.app.state.throttle_controller
        assert controller._recovery_task is not None
        assert controller._recovery_task.done() is False

    assert controller._recovery_task is None


@pytest.mark.asyncio
async def test_proxy_upstream_429_notifies_controller_with_retry_after(monkeypatch):
    """Proxy should parse Retry-After and call controller on upstream 429."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport, base_url="http://testserver"
    ) as client:
        await client.get("/health")

        async def fake_request(
            method, url, params=None, headers=None, content=None, timeout=None
        ):
            return httpx.Response(
                status_code=429,
                content=b'{"detail":"upstream throttled"}',
                headers={
                    "Content-Type": "application/json",
                    "Retry-After": "7",
                    "X-Upstream": "yes",
                },
            )

        called = {"retry_after": None}

        async def fake_on_429(retry_after):
            called["retry_after"] = retry_after

        monkeypatch.setattr(app.state.http_client, "request", fake_request)
        monkeypatch.setattr(
            app.state.throttle_controller, "on_upstream_429", fake_on_429
        )

        response = await client.get("/v1/models")
        assert response.status_code == 429
        assert response.headers["x-upstream"] == "yes"
        assert response.json() == {"detail": "upstream throttled"}
        assert called["retry_after"] == 7


@pytest.mark.asyncio
async def test_proxy_upstream_429_without_retry_after_calls_controller_with_none(
    monkeypatch,
):
    """Missing Retry-After should call controller with None."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport, base_url="http://testserver"
    ) as client:
        await client.get("/health")

        async def fake_request(
            method, url, params=None, headers=None, content=None, timeout=None
        ):
            return httpx.Response(
                status_code=429,
                content=b'{"detail":"upstream throttled"}',
                headers={"Content-Type": "application/json"},
            )

        called = {"retry_after": "unset"}

        async def fake_on_429(retry_after):
            called["retry_after"] = retry_after

        monkeypatch.setattr(app.state.http_client, "request", fake_request)
        monkeypatch.setattr(
            app.state.throttle_controller, "on_upstream_429", fake_on_429
        )

        response = await client.get("/v1/models")
        assert response.status_code == 429
        assert called["retry_after"] is None


@pytest.mark.asyncio
async def test_non_429_upstream_response_does_not_trigger_controller(monkeypatch):
    """Only upstream 429 should notify adaptive controller."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport, base_url="http://testserver"
    ) as client:
        await client.get("/health")

        async def fake_request(
            method, url, params=None, headers=None, content=None, timeout=None
        ):
            return httpx.Response(
                status_code=200,
                content=b'{"ok": true}',
                headers={"Content-Type": "application/json"},
            )

        called = {"count": 0}

        async def fake_on_429(_retry_after):
            called["count"] += 1

        monkeypatch.setattr(app.state.http_client, "request", fake_request)
        monkeypatch.setattr(
            app.state.throttle_controller, "on_upstream_429", fake_on_429
        )

        response = await client.get("/v1/models")
        assert response.status_code == 200
        assert called["count"] == 0

"""Integration tests for throttle middleware."""

import httpx
import pytest

from app.main import app
from app.throttling.limiter import SlidingWindowLimiter


async def _fake_upstream_ok(
    method, url, params=None, headers=None, content=None, timeout=None
):
    return httpx.Response(
        status_code=200,
        content=b'{"ok": true}',
        headers={"Content-Type": "application/json"},
    )


@pytest.mark.asyncio
async def test_non_model_path_bypasses_throttle_when_window_full(monkeypatch):
    """Paths outside MODEL_PATHS should bypass throttling unconditionally."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport, base_url="http://testserver"
    ) as client:
        await client.get("/health")
        monkeypatch.setattr(app.state.http_client, "request", _fake_upstream_ok)
        app.state.throttle_limiter = SlidingWindowLimiter()
        app.state.throttle_controller._current_cap = 1
        await client.post("/responses", json={"input": "a"})  # consume single slot

        response = await client.get("/health")
        assert response.status_code == 200


@pytest.mark.asyncio
async def test_rejected_requests_include_all_rate_limit_headers(monkeypatch):
    """Throttled responses should return all required rate-limit headers."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport, base_url="http://testserver"
    ) as client:
        await client.get("/health")
        monkeypatch.setattr(app.state.http_client, "request", _fake_upstream_ok)
        app.state.throttle_limiter = SlidingWindowLimiter()
        app.state.throttle_controller._current_cap = 1

        first = await client.post("/responses", json={"input": "first"})
        assert first.status_code == 200

        second = await client.post("/responses", json={"input": "second"})
        assert second.status_code == 429
        assert second.headers["X-RateLimit-Limit"] == "1"
        assert second.headers["X-RateLimit-Remaining"] == "0"
        assert second.headers["X-RateLimit-Reset"]
        assert int(second.headers["Retry-After"]) >= 1


@pytest.mark.asyncio
async def test_x_rate_limit_limit_reflects_dynamic_current_cap(monkeypatch):
    """Limit header should use controller's dynamic cap rather than a constant."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport, base_url="http://testserver"
    ) as client:
        await client.get("/health")
        monkeypatch.setattr(app.state.http_client, "request", _fake_upstream_ok)
        app.state.throttle_limiter = SlidingWindowLimiter()
        app.state.throttle_controller._current_cap = 3

        for _ in range(3):
            response = await client.post("/responses", json={"input": "ok"})
            assert response.status_code == 200

        rejected = await client.post("/responses", json={"input": "overflow"})
        assert rejected.status_code == 429
        assert rejected.headers["X-RateLimit-Limit"] == "3"


@pytest.mark.asyncio
async def test_allowed_request_injects_remaining_header(monkeypatch):
    """Allowed model-path responses should include remaining capacity header."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport, base_url="http://testserver"
    ) as client:
        await client.get("/health")
        monkeypatch.setattr(app.state.http_client, "request", _fake_upstream_ok)
        app.state.throttle_limiter = SlidingWindowLimiter()
        app.state.throttle_controller._current_cap = 3

        response = await client.post("/responses", json={"input": "a"})
        assert response.status_code == 200
        assert response.headers["X-RateLimit-Remaining"] == "2"

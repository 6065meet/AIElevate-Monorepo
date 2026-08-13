"""Tests for /throttle/status endpoint."""

import httpx
import pytest

from app.main import app


def test_throttle_status_endpoint_returns_200_and_json_content_type(test_client):
    """Status endpoint should be reachable and return JSON."""
    response = test_client.get("/throttle/status")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/json")


def test_throttle_status_nominal_state_and_null_last_429(test_client):
    """Nominal state should report baseline cap and null last_429_at."""
    controller = app.state.throttle_controller
    controller._current_cap = controller._cap
    controller._cooldown_until = controller._clock() - 1
    controller._last_429_at = None
    controller._upstream_429_count = 0
    controller.set_window_count(0)

    response = test_client.get("/throttle/status")
    body = response.json()

    assert body["state"] == "nominal"
    assert body["seconds_until_recovery"] == 0
    assert body["last_429_at"] is None


def test_throttle_status_degraded_state(test_client):
    """Degraded state should appear when cap < baseline and cooldown active."""
    controller = app.state.throttle_controller
    controller._current_cap = controller._cap - 5
    controller._cooldown_until = controller._clock() + 14
    controller._last_429_at = "2026-03-05T14:22:11Z"
    controller._upstream_429_count = 3
    controller.set_window_count(18)

    response = test_client.get("/throttle/status")
    body = response.json()

    assert body["state"] == "degraded"
    assert body["current_cap"] == controller._cap - 5
    assert body["baseline_cap"] == controller._cap
    assert body["window_count"] == 18
    assert body["upstream_429_total"] == 3
    assert body["last_429_at"] == "2026-03-05T14:22:11Z"
    assert body["seconds_until_recovery"] >= 1


def test_throttle_status_recovering_state(test_client):
    """Recovering state should appear when cap < baseline and cooldown expired."""
    controller = app.state.throttle_controller
    controller._current_cap = controller._cap - 2
    controller._cooldown_until = controller._clock() - 1
    controller._upstream_429_count = 1
    controller.set_window_count(2)

    response = test_client.get("/throttle/status")
    body = response.json()

    assert body["state"] == "recovering"
    assert body["seconds_until_recovery"] == 0


@pytest.mark.asyncio
async def test_throttle_status_shape_after_simulated_429_through_controller():
    """Status response should have expected shape after a controller 429 event."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport, base_url="http://testserver"
    ) as client:
        await client.get("/health")
        controller = app.state.throttle_controller
        await controller.on_upstream_429(10)
        controller.set_window_count(5)

        response = await client.get("/throttle/status")
        body = response.json()

        assert response.status_code == 200
        assert set(body.keys()) == {
            "state",
            "current_cap",
            "baseline_cap",
            "window_count",
            "upstream_429_total",
            "last_429_at",
            "seconds_until_recovery",
        }
        assert body["upstream_429_total"] >= 1
        assert body["last_429_at"] is not None

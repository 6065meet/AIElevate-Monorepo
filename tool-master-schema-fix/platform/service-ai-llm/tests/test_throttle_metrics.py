"""Tests for throttle-specific Prometheus metrics."""

import asyncio
from unittest.mock import AsyncMock

import httpx

from app.api.v1.endpoints.metrics import (
    LLM_THROTTLE_ADAPTIVE_CAP,
    LLM_THROTTLE_INBOUND_REJECTED_TOTAL,
    LLM_THROTTLE_UPSTREAM_429_TOTAL,
    LLM_THROTTLE_WINDOW_COUNT,
)
from app.core.config import settings
from app.main import app
from app.throttling.limiter import SlidingWindowLimiter


def _counter_total_value(counter, sample_name: str) -> float:
    samples = counter.collect()[0].samples
    for sample in samples:
        if sample.name == sample_name:
            return float(sample.value)
    return 0.0


def _gauge_value(gauge, sample_name: str) -> float:
    samples = gauge.collect()[0].samples
    for sample in samples:
        if sample.name == sample_name:
            return float(sample.value)
    return 0.0


def test_throttle_metrics_present_in_metrics_output_from_startup(test_client):
    """All throttle metrics should be exposed on /metrics."""
    response = test_client.get("/metrics")
    body = response.text
    assert "llm_throttle_inbound_allowed_total" in body
    assert "llm_throttle_inbound_rejected_total" in body
    assert "llm_throttle_upstream_429_total" in body
    assert "llm_throttle_adaptive_cap" in body
    assert "llm_throttle_window_count" in body


def test_adaptive_cap_metric_initializes_and_updates_on_cap_change(test_client):
    """Adaptive cap gauge should initialize to baseline and track changes."""
    test_client.get("/health")
    assert (
        _gauge_value(LLM_THROTTLE_ADAPTIVE_CAP, "llm_throttle_adaptive_cap")
        == settings.LLM_THROTTLE_CAP
    )

    controller = app.state.throttle_controller
    asyncio.run(controller.on_upstream_429(10))

    assert (
        _gauge_value(LLM_THROTTLE_ADAPTIVE_CAP, "llm_throttle_adaptive_cap")
        == controller.current_cap
    )


def test_inbound_rejected_counter_increments_once_per_rejected_request(
    test_client, monkeypatch
):
    """Rejected request should increment inbound rejected counter exactly once."""

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(app.state.http_client, "request", fake_request)
    app.state.throttle_limiter = SlidingWindowLimiter()
    app.state.throttle_controller._current_cap = 1

    before = _counter_total_value(
        LLM_THROTTLE_INBOUND_REJECTED_TOTAL, "llm_throttle_inbound_rejected_total"
    )

    test_client.post("/responses", json={"input": "one"})
    response = test_client.post("/responses", json={"input": "two"})
    assert response.status_code == 429

    after = _counter_total_value(
        LLM_THROTTLE_INBOUND_REJECTED_TOTAL, "llm_throttle_inbound_rejected_total"
    )
    assert after - before == 1.0


def test_upstream_429_counter_increments_once_per_upstream_429(
    test_client, monkeypatch
):
    """Upstream 429 should increment upstream counter exactly once."""

    async def fake_429_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        return httpx.Response(
            status_code=429,
            content=b'{"detail":"rate limited"}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(
        app.state,
        "http_client",
        AsyncMock(request=fake_429_request),
        raising=False,
    )

    before = _counter_total_value(
        LLM_THROTTLE_UPSTREAM_429_TOTAL, "llm_throttle_upstream_429_total"
    )
    response = test_client.get("/v1/models")
    assert response.status_code == 429
    after = _counter_total_value(
        LLM_THROTTLE_UPSTREAM_429_TOTAL, "llm_throttle_upstream_429_total"
    )
    assert after - before == 1.0


def test_window_count_gauge_reflects_current_sliding_window_count(
    test_client, monkeypatch
):
    """Window count gauge should track active timestamp count after requests."""

    async def fake_request(
        method, url, params=None, headers=None, content=None, timeout=None
    ):
        return httpx.Response(
            status_code=200,
            content=b'{"ok": true}',
            headers={"Content-Type": "application/json"},
        )

    monkeypatch.setattr(app.state.http_client, "request", fake_request)
    app.state.throttle_limiter = SlidingWindowLimiter()
    app.state.throttle_controller._current_cap = 3

    response = test_client.post("/responses", json={"input": "one"})
    assert response.status_code == 200

    window_count = _gauge_value(LLM_THROTTLE_WINDOW_COUNT, "llm_throttle_window_count")
    assert window_count == 1.0

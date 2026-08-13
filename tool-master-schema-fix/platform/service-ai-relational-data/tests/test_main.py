"""Tests for main application."""

from unittest.mock import AsyncMock, MagicMock

import pytest


def test_app_import():
    """Test that the app can be imported without errors."""
    from app.main import app

    assert app is not None
    assert "Relational Data" in app.title


def test_app_has_routes():
    """Test that the app has routes registered."""
    from app.main import app

    routes = [route.path for route in app.routes]
    assert "/health" in routes
    assert "/metrics" in routes


def test_app_has_middleware():
    """Test that CORS middleware is configured."""
    from app.main import app

    # Check middleware is present
    assert len(app.user_middleware) > 0


def test_prometheus_metrics_exist():
    """Test that Prometheus metrics are defined."""
    from app.main import http_request_duration_seconds, http_requests_total

    assert http_requests_total is not None
    assert http_request_duration_seconds is not None


def test_logger_configured():
    """Test that logger is configured."""
    from app.main import logger

    assert logger is not None


def test_settings_loaded():
    """Test that settings are loaded in main."""
    from app.main import settings

    assert settings is not None
    assert settings.SERVICE_NAME == "service-ai-relational-data"


@pytest.mark.asyncio
async def test_coordinator_skips_bootstrap_when_ready(monkeypatch):
    """Coordinator should not call bootstrap helper once readiness is marked."""
    import asyncio

    import app.main as main_mod

    calls = 0
    sleep_calls = 0
    pcm = MagicMock()
    pcm.is_ready.return_value = True
    pcm.check_connection = AsyncMock(return_value=True)

    monkeypatch.setattr(
        main_mod,
        "get_container",
        lambda: MagicMock(postgres_connection_manager=lambda: pcm),
    )
    monkeypatch.setattr(
        main_mod,
        "set_bootstrap_status_not_started_if_unset",
        AsyncMock(return_value=None),
    )
    monkeypatch.setattr(main_mod, "is_bootstrap_ready", AsyncMock(return_value=True))

    async def fail_bootstrap(*args, **kwargs):
        nonlocal calls
        calls += 1
        raise AssertionError("bootstrap should not run")

    async def stop_after_one_sleep(*args, **kwargs):
        nonlocal sleep_calls
        sleep_calls += 1
        raise asyncio.CancelledError

    monkeypatch.setattr(main_mod, "_run_bootstrap_if_needed", fail_bootstrap)
    monkeypatch.setattr(main_mod.asyncio, "sleep", stop_after_one_sleep)

    with pytest.raises(asyncio.CancelledError):
        await main_mod._run_coordinator_loop(MagicMock(), MagicMock())

    assert calls == 0
    assert sleep_calls == 1

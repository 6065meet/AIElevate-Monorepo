"""Unit tests for FastAPI application endpoints."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

import app.main as main_mod
from app.main import app


@pytest.fixture
def client():
    """Create a test client for the FastAPI application."""
    return TestClient(app)


def test_read_health(client):
    """Test the health endpoint to ensure it returns the expected response."""
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "Healthy"}


def test_read_health_during_shutdown(client):
    """Health endpoint should report draining status during shutdown."""
    app.state.is_shutting_down = True
    try:
        response = client.get("/health")
        assert response.status_code == 503
        assert response.json() == {"status": "ShuttingDown"}
    finally:
        app.state.is_shutting_down = False


@pytest.mark.asyncio
async def test_lifespan_runs_registered_shutdown_steps(monkeypatch):
    """Lifespan should execute manager close and tracing teardown on shutdown."""
    close_mock = AsyncMock()
    teardown_mock = MagicMock()
    monkeypatch.setattr(
        main_mod.connections, "connections_manager", MagicMock(close=close_mock)
    )
    monkeypatch.setattr(main_mod, "teardown_tracing", teardown_mock)

    async with main_mod.lifespan(main_mod.app):
        pass

    close_mock.assert_awaited_once()
    teardown_mock.assert_called_once()

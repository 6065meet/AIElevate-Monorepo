"""Unit tests for Main endpoints."""

import contextlib

import pytest
from fastapi.testclient import TestClient

from app.main import app, bootstrap_complete, bootstrap_failed


@pytest.fixture
def client():
    """Test client for API requests."""
    # Fresh client per test to avoid cross-test bleed
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def _ready_state(tmp_path, monkeypatch):
    """Ensure these tests run with 'bootstrap finished and healthy' semantics.

    Regardless of other modules. Keep changes minimal and local.
    """
    # Point marker/failed paths at temp files for isolation
    marker = tmp_path / "bootstrap.done"
    failed = tmp_path / "bootstrap.failed"
    monkeypatch.setattr("app.main.MARKER_PATH", str(marker), raising=False)
    monkeypatch.setattr("app.main.FAILED_PATH", str(failed), raising=False)

    # Simulate successful bootstrap
    marker.touch()
    with contextlib.suppress(FileNotFoundError):
        failed.unlink(missing_ok=True)

    bootstrap_failed.clear()
    bootstrap_complete.set()

    yield

    # Cleanup flags
    bootstrap_complete.clear()
    bootstrap_failed.clear()


def test_health_check(client):
    """Test the health check endpoint."""
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "Healthy"}


def test_cors_headers(client):
    """Test CORS headers are set correctly."""
    response = client.options(
        "/",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert "access-control-allow-origin" in response.headers


def test_routers_initialized():
    """Test routers are initialized."""
    # Verify all routers are mounted
    routes = [route.path for route in app.routes]
    assert "/api/v1/workflow-config" in routes


def test_error_handlers_registered(client):
    """Test error handlers are registered."""
    # Test error handling by triggering a 404
    response = client.get("/non-existent-route")
    assert response.status_code == 404
    assert "detail" in response.json()

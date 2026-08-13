"""Unit tests for Main endpoints."""

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client():
    """Test client for API requests."""
    # Fresh client per test to avoid cross-test bleed
    with TestClient(app) as c:
        yield c


def test_health_check(client):
    """Test the health check endpoint."""
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "Healthy"}


def test_health_check_during_shutdown(client):
    """Health endpoint should return draining state during shutdown."""
    app.state.is_shutting_down = True
    try:
        response = client.get("/health")
        assert response.status_code == 503
        assert response.json() == {"status": "ShuttingDown"}
    finally:
        app.state.is_shutting_down = False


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
    assert "/api/v1/claims" in routes


def test_error_handlers_registered(client):
    """Test error handlers are registered."""
    # Test error handling by triggering a 404
    response = client.get("/non-existent-route")
    assert response.status_code == 404
    assert "detail" in response.json()

"""Unit tests for FastAPI application endpoints."""

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client():
    """Create a test client for the FastAPI application."""
    return TestClient(app)


def test_healthcheck(client):
    """Test the health endpoint to ensure it returns the expected response."""
    response = client.get("/")
    assert response.status_code == 200
    assert response.json() == {"status": "OK"}


def test_healthcheck_invalid_method(client):
    """Test that invalid HTTP methods on the healthcheck endpoint return a 405."""
    response = client.post("/")
    assert response.status_code == 405


def test_metrics(client):
    """Test the metrics endpoint to ensure it returns Prometheus-formatted metrics."""
    response = client.get("/metrics")

    # Assert that the status code is 200 (OK)
    assert response.status_code == 200

    # Check that the response content type is correct for Prometheus
    assert response.headers["Content-Type"] == "text/plain; charset=utf-8"

    # Assert that some expected metrics are present
    assert "# HELP http_requests_total Total number of HTTP requests" in response.text
    assert "# TYPE http_requests_total counter" in response.text


def test_metrics_collection(client):
    """Test if metrics are being correctly collected and updated."""
    # / and /metrics are excluded from counting; use a real application request
    # to drive the counter.  A 404 to an unknown path goes through the full
    # middleware and increments http_requests_total with status=404.
    client.get("/nonexistent-for-metrics-test")

    # Now fetch the metrics
    response = client.get("/metrics")

    # endpoint label was removed from the gateway counter (catch-all routes
    # like /data{path:path} carry no diagnostic value).  method + status only.
    assert "http_requests_total" in response.text
    assert 'method="GET"' in response.text
    assert 'status="404"' in response.text


def test_404_error(client):
    """Test that a 404 error is returned for an invalid endpoint."""
    response = client.get("/nonexistent-endpoint")
    assert response.status_code == 404
    assert "detail" in response.json()


def test_healthcheck_reports_shutdown_state(client):
    """Root health endpoint should report draining status during shutdown."""
    app.state.is_shutting_down = True
    try:
        response = client.get("/")
        assert response.status_code == 503
        assert response.json() == {"status": "ShuttingDown"}
    finally:
        app.state.is_shutting_down = False


def test_health_probe_reports_shutdown_state(client):
    """Readiness probe should report draining status during shutdown."""
    app.state.is_shutting_down = True
    try:
        response = client.get("/health")
        assert response.status_code == 503
        assert response.json() == {"status": "ShuttingDown"}
    finally:
        app.state.is_shutting_down = False

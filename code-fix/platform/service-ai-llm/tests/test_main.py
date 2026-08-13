"""Tests for the main application setup and core functionality."""

from app.main import REQUEST_COUNT, REQUEST_LATENCY, app


def test_health_endpoint(test_client):
    """Test the health check endpoint."""
    response = test_client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "Healthy"}


def test_cors_configuration(test_client):
    """Test CORS headers are properly configured."""
    origin = "http://test-origin.com"
    response = test_client.options(
        "/",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert "access-control-allow-origin" in response.headers
    assert response.headers["access-control-allow-origin"] == origin


def test_metrics_middleware(test_client):
    """Test metrics are collected for requests."""
    # Make test requests
    test_client.get("/health")
    test_client.get("/non-existent-route")

    # Check request count metrics
    samples = REQUEST_COUNT.collect()[0].samples
    status_codes = {s.labels["status_code"] for s in samples}
    assert "200" in status_codes
    assert "404" in status_codes

    # Check latency metrics
    latency_samples = REQUEST_LATENCY.collect()[0].samples
    endpoints = {s.labels["endpoint"] for s in latency_samples}
    assert "/health" in endpoints
    assert "/non-existent-route" in endpoints


def test_routers_registered():
    """Test all API routers are properly registered."""
    routes = [route.path for route in app.routes]
    assert any(path.startswith("/api/v1/chat") for path in routes)
    assert any(path.startswith("/api/v1/gpt") for path in routes)
    assert "/metrics" in routes
    assert "/health" in routes


def test_metrics_endpoint(test_client):
    """Test metrics endpoint returns Prometheus data."""
    # Generate some traffic
    test_client.get("/health")
    response = test_client.get("/metrics")
    assert response.status_code == 200
    assert "http_requests_total" in response.text

"""Unit tests for Main endpoints."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_check():
    """Test the health check endpoint."""
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "Healthy"}


def test_cors_headers():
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
    assert "/api/v1/tools" in routes
    assert "/metrics" in routes


def test_error_handlers_registered():
    """Test error handlers are registered."""
    # Test error handling by triggering a 404
    response = client.get("/non-existent-route")
    assert response.status_code == 404
    assert "detail" in response.json()


def test_metrics_endpoint():
    """Test the /metrics endpoint returns Prometheus data."""
    response = client.get("/metrics")
    assert response.status_code == 200
    assert "http_requests_total" in response.text


def test_middleware_excludes_infra_paths():
    """Excluded paths must not increment the request counter."""
    # Snapshot rendered exposition before the call.
    before_text = client.get("/metrics").text
    client.get("/health")
    after_text = client.get("/metrics").text

    # The counter line for /health with status 200 must not appear in
    # either snapshot — if exclusion is working it should never be present.
    assert 'endpoint="/health"' not in after_text or (
        after_text == before_text
    ), "/health should be excluded from http_requests_total"

"""Unit tests for FastAPI application endpoints."""

import pytest
from fastapi.testclient import TestClient

from app.main import app, normalize_path_for_metrics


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
    assert "# HELP http_request_duration_seconds Request processing time in seconds" in response.text  # noqa: E501
    assert "# TYPE http_request_duration_seconds histogram" in response.text

def test_metrics_collection(client):
    """Test if metrics are being correctly collected and updated."""
    # Simulate an HTTP request to a specific endpoint
    client.get("/")

    # Now fetch the metrics
    response = client.get("/metrics")
    
    # Ensure the request count metric has been incremented (check the metric label)
    assert 'http_requests_total' in response.text
    # Assert that 'method="GET"' and 'endpoint="/" are in the response text
    assert 'method="GET"' in response.text
    assert 'endpoint="/"' in response.text
    # Also check if the status_code is present (because it's included in the label set)
    assert 'status_code="200"' in response.text

def test_404_error(client):
    """Test that a 404 error is returned for an invalid endpoint."""
    response = client.get("/nonexistent-endpoint")
    assert response.status_code == 404
    assert "detail" in response.json()

def test_normalize_path_for_metrics_uuid():
    """Test that UUIDs in paths are normalized to {id}."""
    path = "/data/api/data/123e4567-e89b-12d3-a456-426614174000"
    normalized = normalize_path_for_metrics(path)
    assert normalized == "/data/api/data/{id}"
    
    # Test with multiple UUIDs
    path = (
        "/data/api/data/123e4567-e89b-12d3-a456-426614174000/child/"
        "fedcba98-7654-3210-fedc-ba9876543210"
    )
    normalized = normalize_path_for_metrics(path)
    assert normalized == "/data/api/data/{id}/child/{id}"


def test_normalize_path_for_metrics_numeric():
    """Test that numeric IDs in paths are normalized to {id}."""
    path = "/claim/api/claim/12345"
    normalized = normalize_path_for_metrics(path)
    assert normalized == "/claim/api/claim/{id}"
    
    # Test with multiple numeric IDs
    path = "/claim/api/claim/12345/status/67890"
    normalized = normalize_path_for_metrics(path)
    assert normalized == "/claim/api/claim/{id}/status/{id}"


def test_normalize_path_for_metrics_hash():
    """Test that long hashes in paths are normalized to {hash}."""
    path = "/workflow/api/workflow/abc123def456789012345678901234567890"
    normalized = normalize_path_for_metrics(path)
    assert normalized == "/workflow/api/workflow/{hash}"


def test_normalize_path_for_metrics_mixed():
    """Test normalization with mixed dynamic segments."""
    path = "/data/api/data/123e4567-e89b-12d3-a456-426614174000/version/123"
    normalized = normalize_path_for_metrics(path)
    assert normalized == "/data/api/data/{id}/version/{id}"


def test_normalize_path_for_metrics_static():
    """Test that static paths remain unchanged."""
    path = "/health"
    normalized = normalize_path_for_metrics(path)
    assert normalized == "/health"
    
    path = "/metrics"
    normalized = normalize_path_for_metrics(path)
    assert normalized == "/metrics"
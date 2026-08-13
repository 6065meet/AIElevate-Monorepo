"""Unit tests for the metrics API endpoints and middleware."""

from unittest.mock import patch

from fastapi import status
from prometheus_client import CollectorRegistry, Counter, Histogram, generate_latest


def test_metrics_endpoint(test_client):
    """Test that the metrics endpoint returns Prometheus metrics data."""
    response = test_client.get("/metrics")

    assert response.status_code == status.HTTP_200_OK
    assert "http_requests_total" in response.text  # Ensures metric is in response
    assert "http_request_duration_seconds" in response.text


def test_metrics_middleware(test_client):
    """Test that the middleware correctly increments request metrics."""
    # Create a separate registry for testing to avoid metric duplication
    test_registry = CollectorRegistry()

    # Define test versions of metrics in the test registry
    test_request_count = Counter(
        "http_requests_total",
        "Total number of requests",
        ["method", "endpoint", "status"],
        registry=test_registry,
    )

    test_request_latency = Histogram(
        "http_request_duration_seconds",
        "Request processing time",
        ["method", "endpoint"],
        registry=test_registry,
    )

    # Mock the global metrics with test ones
    with (
        patch("app.main.REQUEST_COUNT", test_request_count),
        patch("app.main.REQUEST_LATENCY", test_request_latency),
    ):
        # Make a test request — /docs is always available, returns 200, and is
        # not in _EXCLUDED_PATHS so the counter will be incremented.
        response = test_client.get("/docs")

        assert response.status_code == status.HTTP_200_OK

        # Retrieve metrics from the test registry
        metrics_data = generate_latest(test_registry)

        # Verify that request count metric is updated
        assert b"http_requests_total" in metrics_data
        assert b'method="GET"' in metrics_data
        assert b'endpoint="/docs"' in metrics_data

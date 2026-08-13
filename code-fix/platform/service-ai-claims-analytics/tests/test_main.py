"""Unit tests for the main FastAPI app."""

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


@pytest.fixture
def mock_logger():
    """Mock logger to test logging middleware."""
    with patch("app.main.logger") as mock_logger:
        yield mock_logger


@pytest.fixture
def mock_metrics():
    """Mock Prometheus metrics to prevent actual incrementing during tests."""
    with patch("app.main.REQUEST_COUNT") as mock_request_count, patch(
        "app.main.REQUEST_LATENCY"
    ) as mock_request_latency:
        yield mock_request_count, mock_request_latency


def test_health_check():
    """Test the health check endpoint."""
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "Healthy"}


def test_logging_middleware(mock_logger, mock_metrics):
    """Test that the logging middleware logs requests and increments metrics."""
    mock_request_count, mock_request_latency = mock_metrics

    response = client.get("/health")

    assert response.status_code == 200

    # Check logging calls
    mock_logger.info.assert_any_call("Incoming request: GET /health from testclient")
    mock_logger.info.assert_any_call("Response sent: GET /health 200")

    # Check Prometheus metric increments
    mock_request_count.labels.assert_called_with(
        method="GET", endpoint="/health", status_code=200
    )
    assert mock_request_count.labels().inc.call_count >= 1
    mock_request_latency.labels.assert_called_with(method="GET", endpoint="/health")
    assert mock_request_count.labels().inc.call_count >= 1

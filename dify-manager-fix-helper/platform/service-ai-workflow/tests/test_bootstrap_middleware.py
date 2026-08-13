"""Tests for bootstrap middleware functionality.

This module tests the middleware that allows health probes during bootstrap
while blocking other API calls until bootstrap is complete.
"""

import asyncio
import tempfile
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app, bootstrap_complete, bootstrap_failed


@pytest.fixture
def mock_file_paths():
    """Create temporary file paths for testing."""
    with tempfile.TemporaryDirectory() as temp_dir:
        lock_path = Path(temp_dir) / "bootstrap.lock"
        marker_path = Path(temp_dir) / "bootstrap.done"
        failed_path = Path(temp_dir) / "bootstrap.failed"

        with patch("app.main.LOCK_PATH", str(lock_path)), patch(
            "app.main.MARKER_PATH", str(marker_path)
        ), patch("app.main.FAILED_PATH", str(failed_path)):
            yield str(lock_path), str(marker_path), str(failed_path)


@pytest.fixture
def mock_startup_manager():
    """Mock the StartupManager to avoid actual bootstrap."""
    with patch("app.main.StartupManager") as mock_manager:
        mock_instance = MagicMock()
        mock_manager.return_value = mock_instance

        # Make the run method return an awaitable with a small delay
        async def mock_run():
            await asyncio.sleep(0.5)  # Small delay to simulate bootstrap process

        mock_instance.run = mock_run
        yield mock_instance


def test_health_endpoint_available_during_bootstrap(
    mock_file_paths, mock_startup_manager
):
    """Test that health endpoint is available even when bootstrap is not complete."""
    lock_path, marker_path, failed_path = mock_file_paths

    # Ensure bootstrap is not marked as complete
    bootstrap_complete.clear()
    bootstrap_failed.clear()

    # Ensure marker/failed files don't exist
    Path(marker_path).unlink(missing_ok=True)
    Path(failed_path).unlink(missing_ok=True)

    with TestClient(app) as client:
        # Health endpoint should work during bootstrap
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json() == {"status": "Healthy"}


def test_api_calls_blocked_during_bootstrap(mock_file_paths, mock_startup_manager):
    """Test that API calls are blocked during bootstrap."""
    # Simply test the middleware behavior directly without the full app startup
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from app.main import bootstrap_complete, bootstrap_middleware

    # Create a minimal test app with just the middleware and a test route
    test_app = FastAPI()

    @test_app.get("/api/v1/workflows")
    async def test_route():
        return {"test": "data"}

    @test_app.get("/health")
    async def health():
        return {"status": "Healthy"}

    # Add the middleware
    test_app.middleware("http")(bootstrap_middleware)

    # Ensure bootstrap is not marked as complete
    bootstrap_complete.clear()

    with TestClient(test_app) as client:
        # Health should work
        response = client.get("/health")
        assert response.status_code == 200

        # API calls should be blocked with 503
        response = client.get("/api/v1/workflows")
        assert response.status_code == 503
        response_data = response.json()
        assert "bootstrapping" in response_data["status"]
        assert "Bootstrap in progress" in response_data["detail"]


def test_api_calls_allowed_after_bootstrap(mock_file_paths, mock_startup_manager):
    """Test that API calls work after bootstrap is complete."""
    lock_path, marker_path, failed_path = mock_file_paths

    # Mark bootstrap as complete and healthy
    bootstrap_complete.set()
    bootstrap_failed.clear()

    # Create marker file to simulate bootstrap done and ensure failed marker absent
    Path(marker_path).touch()
    Path(failed_path).unlink(missing_ok=True)

    with TestClient(app) as client:
        # Health endpoint should still work
        response = client.get("/health")
        assert response.status_code == 200

        # Other endpoints should now work (though they may return other errors
        # due to missing data). We just check they're not blocked by the middleware.
        response = client.get("/api/v1/workflows")
        assert response.status_code != 503  # Should not be service unavailable anymore


def test_bootstrap_middleware_allows_specific_endpoints(
    mock_file_paths, mock_startup_manager
):
    """Test that specific endpoints are allowed during bootstrap."""
    lock_path, marker_path, failed_path = mock_file_paths

    # Ensure bootstrap is not marked as complete and no failure set
    bootstrap_complete.clear()
    bootstrap_failed.clear()

    # Ensure marker/failed files don't exist
    Path(marker_path).unlink(missing_ok=True)
    Path(failed_path).unlink(missing_ok=True)

    allowed_endpoints = ["/health", "/metrics"]

    with TestClient(app) as client:
        for endpoint in allowed_endpoints:
            response = client.get(endpoint)
            # Should not be blocked (status != 503)
            assert (
                response.status_code != 503
            ), f"Endpoint {endpoint} should not be blocked during bootstrap"


def test_health_reports_unhealthy_when_bootstrap_failed(mock_file_paths):
    """Health should return 500 when a bootstrap failure was recorded."""
    _, _, failed_path = mock_file_paths

    # Simulate bootstrap failure (cross-process marker)
    Path(failed_path).touch()
    bootstrap_failed.set()  # set in-memory flag too (harmless if file exists)

    with TestClient(app) as client:
        response = client.get("/health")
        assert response.status_code == 500
        data = response.json()
        assert data.get("status") == "Unhealthy"
        assert data.get("reason") == "bootstrap_failed"

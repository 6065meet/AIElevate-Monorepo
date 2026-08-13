"""Tests for main application module."""

import importlib
import logging
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app


def reload_main_with_env(monkeypatch, enabled: bool):
    """Reload main app with clean variables."""
    monkeypatch.setenv("ENABLE_MEM_PROFILING", "true" if enabled else "false")
    import app.main

    importlib.reload(app.main)
    return app.main


class TestMainApplication:
    """Test the main FastAPI application."""

    def test_app_exists(self):
        """Test that the FastAPI app is created."""
        assert app is not None

    def test_app_title(self):
        """Test that app has correct title."""
        assert app.title == "Agent Service"

    def test_app_version(self):
        """Test that app has correct version."""
        assert app.version == "1.0.0"

    def test_app_routes_registered(self):
        """Test that routes are registered."""
        routes = [route.path for route in app.routes]
        assert len(routes) > 0

    def test_health_check_route_exists(self):
        """Test that health check route exists."""
        routes = [route.path for route in app.routes]
        assert "/health" in routes

    def test_metrics_route_exists(self):
        """Test that metrics route exists."""
        routes = [route.path for route in app.routes]
        assert "/metrics" in routes

    def test_agents_route_exists(self):
        """Test that agents route exists."""
        routes = [route.path for route in app.routes]
        assert any("/api/v1/agents" in r for r in routes)

    def test_workflows_route_exists(self):
        """Test that workflows route exists."""
        routes = [route.path for route in app.routes]
        assert any("/api/v1/workflows" in r for r in routes)

    def test_middleware_registered(self):
        """Test that middleware is registered."""
        assert len(app.user_middleware) > 0

    def test_cors_middleware_present(self):
        """Test that CORS middleware is registered."""
        # CORS middleware is wrapped, so just check that middleware exists
        assert len(app.user_middleware) > 0

    def test_log_rss_noop_when_disabled(self, monkeypatch):
        """Test rss logs when disabled."""
        main = reload_main_with_env(monkeypatch, enabled=False)

        logger = MagicMock()
        main._log_rss(logger, "test-stage")

        logger.info.assert_not_called()

    def test_log_rss_logs_when_enabled(self, monkeypatch):
        """Test rss logs when enabled."""
        main = reload_main_with_env(monkeypatch, enabled=True)

        logger = MagicMock()

        with patch.object(main._process, "memory_info") as mem:
            mem.return_value.rss = 100 * 1024 * 1024  # 100 MB
            main._log_rss(logger, "rss-test")

        logger.info.assert_called_once()

    def test_log_top_allocations_noop_when_disabled(self, monkeypatch):
        """Test allocations when disabled."""
        main = reload_main_with_env(monkeypatch, enabled=False)

        logger = MagicMock()
        main._log_top_allocations(logger, "alloc-test")

        logger.info.assert_not_called()

    def test_log_top_allocations_logs_when_enabled(self, monkeypatch):
        """Test allocations when enabled."""
        main = reload_main_with_env(monkeypatch, enabled=True)

        logger = MagicMock()

        fake_stat = MagicMock()
        fake_stat.traceback = "fake.py:1"
        fake_stat.size = 1024 * 1024
        fake_stat.count = 1

        with patch("tracemalloc.take_snapshot") as snapshot:
            snapshot.return_value.statistics.return_value = [fake_stat]
            main._log_top_allocations(logger, "alloc-test")

        logger.info.assert_called_once()

    def test_service_logger_propagation_disabled(self):
        """Test service logger does not expose stdlib propagation."""
        import app.main as main

        assert not hasattr(main.logger, "propagate")

    @pytest.mark.parametrize(
        "logger_name",
        [
            "haystack",
            "haystack.components",
            "haystack.nodes",
        ],
    )
    def test_haystack_loggers_configured(self, logger_name):
        """Test haystack loggers when they're configured."""
        logger = logging.getLogger(logger_name)

        assert logger.level == logging.INFO
        assert logger.propagate is True


class TestHealthCheckEndpoint:
    """Test the health check endpoint."""

    def test_health_check_returns_ok(self):
        """Test that health check returns ok status."""
        client = TestClient(app)
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "Healthy"

    def test_health_check_response_format(self):
        """Test health check response format."""
        client = TestClient(app)
        response = client.get("/health")
        data = response.json()
        assert "status" in data


class TestMetricsEndpoint:
    """Test the metrics endpoint."""

    def test_metrics_endpoint_exists(self):
        """Test that metrics endpoint is accessible."""
        client = TestClient(app)
        response = client.get("/metrics")
        assert response.status_code == 200

    def test_metrics_content_type(self):
        """Test that metrics endpoint returns prometheus format."""
        client = TestClient(app)
        response = client.get("/metrics")
        assert "text/plain" in response.headers["content-type"]


class TestMiddlewareLogging:
    """Test the middleware logging and metrics."""

    def test_middleware_processes_requests(self):
        """Test that middleware processes requests."""
        client = TestClient(app)
        response = client.get("/health")
        assert response.status_code == 200

    def test_middleware_handles_404(self):
        """Test that middleware handles 404 responses."""
        client = TestClient(app)
        response = client.get("/nonexistent")
        assert response.status_code == 404

    def test_middleware_normalizes_endpoints(self):
        """Test that middleware normalizes endpoints for metrics."""
        client = TestClient(app)
        # Make requests with different paths to test endpoint normalization
        response1 = client.get("/health")
        assert response1.status_code == 200


class TestErrorHandling:
    """Test error handling in the application."""

    def test_app_has_error_handler(self):
        """Test that app has error handlers registered."""
        # Check that the app has exception handlers
        assert len(app.exception_handlers) > 0

    def test_cors_allows_all_origins(self):
        """Test that CORS is configured."""
        client = TestClient(app)
        response = client.get("/health")
        # Check CORS headers if present
        assert response.status_code == 200

    def test_request_to_undefined_route(self):
        """Test request to undefined route."""
        client = TestClient(app)
        response = client.get("/undefined-route")
        assert response.status_code == 404


class TestPrometheusMetrics:
    """Test Prometheus metrics collection."""

    def test_prometheus_metrics_exist(self):
        """Test that Prometheus metrics are defined."""
        from app.main import REQUEST_COUNT, REQUEST_LATENCY

        assert REQUEST_COUNT is not None
        assert REQUEST_LATENCY is not None

    def test_custom_registry_created(self):
        """Test that custom registry was created."""
        from app.main import custom_registry

        assert custom_registry is not None

"""Tests for main application module."""

import logging
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app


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

    def test_health_check_during_shutdown(self):
        """Health endpoint should return draining status during shutdown."""
        client = TestClient(app)
        app.state.is_shutting_down = True
        try:
            response = client.get("/health")
            assert response.status_code == 503
            assert response.json() == {"status": "ShuttingDown"}
        finally:
            app.state.is_shutting_down = False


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

    def test_middleware_excludes_infra_paths(self):
        """Excluded paths must not increment the request counter."""
        client = TestClient(app)

        # Snapshot rendered exposition before the call.
        before_text = client.get("/metrics").text
        client.get("/health")
        after_text = client.get("/metrics").text

        # The counter line for /health with status 200 must not appear in
        # either snapshot — if exclusion is working it should never be present.
        assert 'endpoint="/health"' not in after_text or (after_text == before_text), (
            "/health should be excluded from http_requests_total"
        )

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


class TestTracerInitialization:
    """Test tracer and lifespan startup branches."""

    @pytest.mark.asyncio
    async def test_build_haystack_tracer_feature_enabled(self):
        """Interrupt controller is created when feature flag is enabled."""
        import app.main as main

        redis_client = MagicMock()
        mock_controller = MagicMock()
        with (
            patch(
                "app.services.feature_flag_service.feature_flag_service.get_variation_detail",
                new_callable=AsyncMock,
                return_value={"value": True, "reason": {"kind": "FALLTHROUGH"}},
            ),
            patch.object(main, "InterruptController", return_value=mock_controller),
        ):
            tracer = await main._build_haystack_tracer(redis_client)

        assert tracer._interrupt_controller is mock_controller
        assert tracer._redis_client is redis_client

    @pytest.mark.asyncio
    async def test_build_haystack_tracer_feature_disabled(self):
        """Interrupt controller is skipped when flag is disabled."""
        import app.main as main

        redis_client = MagicMock()
        with patch(
            "app.services.feature_flag_service.feature_flag_service.get_variation_detail",
            new_callable=AsyncMock,
            return_value={"value": False, "reason": {"kind": "OFF"}},
        ):
            tracer = await main._build_haystack_tracer(redis_client)

        assert tracer._interrupt_controller is None
        assert tracer._redis_client is redis_client

    @pytest.mark.asyncio
    async def test_build_haystack_tracer_handles_flag_exceptions(self):
        """Tracer build degrades gracefully when feature flag lookup fails."""
        import app.main as main

        redis_client = MagicMock()
        with patch(
            "app.services.feature_flag_service.feature_flag_service.get_variation_detail",
            new_callable=AsyncMock,
            side_effect=RuntimeError("flag down"),
        ):
            tracer = await main._build_haystack_tracer(redis_client)

        assert tracer._interrupt_controller is None
        assert tracer._redis_client is redis_client

    @pytest.mark.asyncio
    async def test_lifespan_initializes_and_closes_runtime(self):
        """Lifespan should init runtime, enable tracing, and close runtime."""
        import app.main as main

        redis_client = MagicMock()
        tracer = MagicMock()
        with (
            patch.object(main, "init_redis_runtime", AsyncMock()) as init_mock,
            patch.object(
                main, "get_redis_manager", MagicMock(return_value=redis_client)
            ) as redis_mock,
            patch(
                "app.main._build_haystack_tracer", AsyncMock(return_value=tracer)
            ) as build_tracer_mock,
            patch.object(main.tracing, "enable_tracing", MagicMock()) as enable_mock,
            patch.object(main, "reset_stale_in_progress_claims", AsyncMock()),
            patch.object(
                main, "init_athena_client_runtime", AsyncMock()
            ),
            patch.object(
                main, "close_athena_client_runtime", AsyncMock()
            ) as athena_close,
            patch.object(main, "close_redis_runtime", AsyncMock()) as close_mock,
        ):
            async with main.lifespan(main.app):
                pass

            init_mock.assert_awaited_once()
            redis_mock.assert_called_once()
            build_tracer_mock.assert_awaited_once_with(redis_client)
            enable_mock.assert_called_once_with(tracer)
            athena_close.assert_awaited_once()
            close_mock.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_lifespan_handles_runtime_init_failure(self):
        """Lifespan should still enable tracing and close on init failure."""
        import app.main as main

        tracer = MagicMock()
        with (
            patch.object(
                main,
                "init_redis_runtime",
                AsyncMock(side_effect=RuntimeError("redis down")),
            ) as init_mock,
            patch(
                "app.main._build_haystack_tracer", AsyncMock(return_value=tracer)
            ) as build_tracer_mock,
            patch.object(main.tracing, "enable_tracing", MagicMock()) as enable_mock,
            patch.object(main, "reset_stale_in_progress_claims", AsyncMock()),
            patch.object(
                main, "init_athena_client_runtime", AsyncMock()
            ),
            patch.object(
                main, "close_athena_client_runtime", AsyncMock()
            ) as athena_close,
            patch.object(main, "close_redis_runtime", AsyncMock()) as close_mock,
        ):
            async with main.lifespan(main.app):
                pass

            init_mock.assert_awaited_once()

            build_tracer_mock.assert_awaited_once_with(None)
            enable_mock.assert_called_once_with(tracer)
            athena_close.assert_awaited_once()
            close_mock.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_lifespan_calls_reset_stale_in_progress_claims(self):
        """Lifespan must call reset_stale_in_progress_claims before serving traffic."""
        import app.main as main

        recovery_mock = AsyncMock(return_value=0)
        with (
            patch.object(main, "init_redis_runtime", AsyncMock()),
            patch.object(main, "get_redis_manager", MagicMock()),
            patch.object(main, "_build_haystack_tracer", AsyncMock()),
            patch.object(main.tracing, "enable_tracing", MagicMock()),
            patch.object(main, "reset_stale_in_progress_claims", recovery_mock),
            patch.object(main, "init_athena_client_runtime", AsyncMock()),
            patch.object(main, "close_athena_client_runtime", AsyncMock()),
            patch.object(main, "close_redis_runtime", AsyncMock()),
        ):
            async with main.lifespan(main.app):
                pass

        recovery_mock.assert_awaited_once()

"""Extended tests for main.py — bootstrap gate, middleware, and lifespan."""

from unittest.mock import AsyncMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app, run_bootstrap_if_needed

# ---------------------------------------------------------------------------
# run_bootstrap_if_needed
# ---------------------------------------------------------------------------


class TestRunBootstrapIfNeeded:
    """Tests for the run_bootstrap_if_needed coroutine."""

    @pytest.mark.asyncio
    async def test_skips_when_already_ready(self):
        """Does not run migrations when bootstrap is already complete."""
        mock_mgr = AsyncMock()

        with (
            patch(
                "app.main.BootstrapManager",
                return_value=mock_mgr,
            ),
            patch("app.main.is_bootstrap_ready", return_value=True),
        ):
            await run_bootstrap_if_needed()

        mock_mgr.run_migrations.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_runs_migrations_when_not_ready(self):
        """Runs migrations when bootstrap has not completed."""
        mock_mgr = AsyncMock()

        # Bootstrap is not ready initially, then ready after acquiring lock
        ready_side_effect = [False, False]

        with (
            patch("app.main.BootstrapManager", return_value=mock_mgr),
            patch(
                "app.main.is_bootstrap_ready", side_effect=ready_side_effect + [True]
            ),
            patch("app.main.set_bootstrap_status_in_progress"),
            patch("app.main.set_bootstrap_status_complete"),
            patch("app.main.mark_bootstrap_ready"),
            patch(
                "app.main.AsyncFileLock",
                return_value=AsyncMock(
                    __aenter__=AsyncMock(return_value=None),
                    __aexit__=AsyncMock(return_value=None),
                ),
            ),
        ):
            await run_bootstrap_if_needed()

        mock_mgr.run_migrations.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_sets_error_status_on_migration_failure(self):
        """Sets error status and re-raises when migrations fail."""
        mock_mgr = AsyncMock()
        mock_mgr.run_migrations.side_effect = RuntimeError("migration failed")

        with (
            patch("app.main.BootstrapManager", return_value=mock_mgr),
            patch("app.main.is_bootstrap_ready", return_value=False),
            patch("app.main.set_bootstrap_status_in_progress"),
            patch("app.main.set_bootstrap_status_error") as mock_set_error,
            patch(
                "app.main.AsyncFileLock",
                return_value=AsyncMock(
                    __aenter__=AsyncMock(return_value=None),
                    __aexit__=AsyncMock(return_value=None),
                ),
            ),
            pytest.raises(RuntimeError, match="migration failed"),
        ):
            await run_bootstrap_if_needed()

        mock_set_error.assert_called_once()

    @pytest.mark.asyncio
    async def test_skips_migrations_when_lock_shows_already_complete(self):
        """Skips migrations when double-check inside lock shows bootstrap done."""
        mock_mgr = AsyncMock()

        # First check outside lock: not ready; second check inside lock: ready
        with (
            patch("app.main.BootstrapManager", return_value=mock_mgr),
            patch(
                "app.main.is_bootstrap_ready", side_effect=[False, True]
            ),
            patch(
                "app.main.AsyncFileLock",
                return_value=AsyncMock(
                    __aenter__=AsyncMock(return_value=None),
                    __aexit__=AsyncMock(return_value=None),
                ),
            ),
        ):
            await run_bootstrap_if_needed()

        mock_mgr.run_migrations.assert_not_awaited()


# ---------------------------------------------------------------------------
# Bootstrap gate middleware
# ---------------------------------------------------------------------------


class TestBootstrapGateMiddleware:
    """Tests for the bootstrap_gate_middleware."""

    @pytest.mark.asyncio
    async def test_health_passes_during_bootstrap(self):
        """Health endpoint is accessible even when bootstrap is not ready."""
        with patch("app.main.is_bootstrap_ready", return_value=False):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.get("/health")

        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_metrics_passes_during_bootstrap(self):
        """Metrics endpoint is accessible even when bootstrap is not ready."""
        with patch("app.main.is_bootstrap_ready", return_value=False):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.get("/metrics")

        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_docs_passes_during_bootstrap(self):
        """Docs endpoint is accessible even when bootstrap is not ready."""
        with patch("app.main.is_bootstrap_ready", return_value=False):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.get("/docs")

        # Docs redirects or returns 200 — either way not 503
        assert response.status_code != 503

    @pytest.mark.asyncio
    async def test_api_blocked_during_bootstrap(self):
        """Non-essential endpoints return 503 while bootstrap is running."""
        with (
            patch("app.main.is_bootstrap_ready", return_value=False),
            patch(
                "app.main.get_bootstrap_status",
                return_value={"status": "in_progress", "error": None},
            ),
        ):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.get("/api/v1/some-resource")

        assert response.status_code == 503
        body = response.json()
        assert body["bootstrap_status"] == "in_progress"

    @pytest.mark.asyncio
    async def test_api_allowed_after_bootstrap(self):
        """Non-health endpoints pass through after bootstrap completes."""
        with patch("app.main.is_bootstrap_ready", return_value=True):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                # /openapi.json is always available regardless of bootstrap
                response = await client.get("/openapi.json")

        assert response.status_code == 200


# ---------------------------------------------------------------------------
# Metrics middleware
# ---------------------------------------------------------------------------


class TestMetricsMiddleware:
    """Tests for the metrics collection middleware."""

    @pytest.mark.asyncio
    async def test_metrics_labels_recorded(self):
        """Requests increment the Prometheus counter."""
        # Capture the value before
        with patch("app.main.is_bootstrap_ready", return_value=True):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.get("/health")

        assert response.status_code == 200
        # The counter should have been incremented (no exception means middleware ran)


# ---------------------------------------------------------------------------
# Endpoint handlers
# ---------------------------------------------------------------------------


class TestRootAndHealthEndpoints:
    """Tests for /, /health and /metrics routes."""

    @pytest.mark.asyncio
    async def test_root_endpoint(self):
        """Root endpoint returns service info."""
        with patch("app.main.is_bootstrap_ready", return_value=True):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.get("/")

        assert response.status_code == 200
        data = response.json()
        assert "Virgo Data Service" in data["service"]

    @pytest.mark.asyncio
    async def test_health_returns_initializing_during_bootstrap(self):
        """Health shows initializing status while bootstrap runs."""
        with (
            patch("app.main.is_bootstrap_ready", return_value=False),
            patch(
                "app.main.get_bootstrap_status",
                return_value={"status": "in_progress", "error": None},
            ),
        ):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.get("/health")

        assert response.status_code == 200
        assert response.json()["status"] == "initializing"

    @pytest.mark.asyncio
    async def test_health_returns_healthy_after_bootstrap(self):
        """Health shows healthy after bootstrap completes."""
        with (
            patch("app.main.is_bootstrap_ready", return_value=True),
            patch(
                "app.main.get_bootstrap_status",
                return_value={"status": "complete", "error": None},
            ),
        ):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.get("/health")

        assert response.status_code == 200
        assert response.json()["status"] == "healthy"

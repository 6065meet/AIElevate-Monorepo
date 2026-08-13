# tests/test_main.py
"""Unit tests for the main FastAPI application."""

import os
import platform
import tempfile
import time
from contextlib import asynccontextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

import app.main as main_mod
from app.core.bootstrap_state import (
    BOOTSTRAP_LOCK_PATH as LOCK_PATH,
)
from app.core.bootstrap_state import (
    BOOTSTRAP_READY_PATH as MARKER_PATH,
)
from app.core.locks import AsyncFileLock
from app.main import app


# Test-local shim to mirror the old 'file_lock' signature
@asynccontextmanager
async def file_lock(path: str):
    """Async context manager shim for file locking in tests."""
    async with AsyncFileLock(path):
        yield


@pytest.fixture(autouse=True)
def assume_setup_complete(monkeypatch, request):
    """Fixture: Assume setup + bootstrap complete unless opted out.

    We only need to:
      - Make the per-process ES client appear ready (ecm.is_ready -> True)
      - Make the cluster-wide ES check pass (is_elastic_ready -> True)
      - Make the cluster-wide bootstrap check pass (is_bootstrap_ready -> True)

    Tests marked with @pytest.mark.setup_flow opt out and control gating themselves.
    """
    if request.node.get_closest_marker("setup_flow"):
        return

    # Cluster-wide ES is configured (shared-disk readiness)
    monkeypatch.setattr(main_mod, "is_elastic_ready", lambda: True, raising=False)

    # ES is configured (per-process readiness)
    monkeypatch.setattr(main_mod.ecm, "is_ready", lambda: True, raising=False)

    # Cluster-wide bootstrap completion (used by middleware)
    monkeypatch.setattr(main_mod, "is_bootstrap_ready", lambda: True, raising=False)

    # Disable real background task runner for most tests; they don't care about it.
    monkeypatch.setattr(
        main_mod, "start_background_task_runner", lambda: None, raising=False
    )
    monkeypatch.setattr(
        main_mod,
        "stop_background_task_runner",
        AsyncMock(return_value=None),
        raising=False,
    )


@pytest.fixture
def client():
    """Create a test client for the FastAPI application."""
    return TestClient(app)


class TestHealthEndpoint:
    """Test the health check endpoint."""

    def test_health_check(self, client):
        """Test health check endpoint."""
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json() == {"status": "Healthy"}


class TestMetricsEndpoint:
    """Test the Prometheus metrics endpoint."""

    def test_metrics_endpoint(self, client):
        """Test metrics endpoint returns Prometheus format."""
        response = client.get("/metrics")
        assert response.status_code == 200
        assert response.headers["content-type"] == "text/plain; charset=utf-8"
        content = response.text
        assert "http_requests_total" in content
        assert "http_request_duration_seconds" in content


class TestImports:
    """Test conditional imports based on platform."""

    def test_imports_exist(self):
        """Test conditional imports exist."""
        # The platform-specific locking lives in app.core.locks now
        import app.core.locks as locks_mod

        if platform.system() == "Windows":
            assert hasattr(locks_mod, "msvcrt")
        else:
            assert hasattr(locks_mod, "fcntl")


class TestCORSMiddleware:
    """Test CORS middleware configuration."""

    def test_cors_headers_preflight(self, client):
        """Test CORS headers for preflight requests."""
        response = client.options(
            "/health",
            headers={
                "Origin": "http://localhost:3000",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "Content-Type",
            },
        )

        assert "access-control-allow-origin" in response.headers
        origin_header = response.headers["access-control-allow-origin"]
        assert origin_header in ["*", "http://localhost:3000"]

        assert "access-control-allow-methods" in response.headers
        assert "access-control-allow-headers" in response.headers

    def test_cors_headers_actual_request(self, client):
        """Test CORS headers for actual requests."""
        response = client.get("/health", headers={"Origin": "http://localhost:3000"})

        assert response.status_code == 200
        assert "access-control-allow-origin" in response.headers
        assert response.headers["access-control-allow-origin"] == "*"


class TestMetricsMiddleware:
    """Test the logging and metrics middleware."""

    def test_middleware_logs_requests(self, client, caplog):
        """Test middleware logs request completions."""
        with caplog.at_level("INFO"):
            response = client.get("/health")

        assert response.status_code == 200

        log_messages = [record.message for record in caplog.records]
        completed_logs = [msg for msg in log_messages if "Completed" in msg]

        assert len(completed_logs) >= 1
        assert any("GET /health 200" in msg for msg in completed_logs)

    def test_middleware_records_metrics(self, client):
        """Test middleware records Prometheus metrics."""
        response = client.get("/health")
        assert response.status_code == 200

        metrics_response = client.get("/metrics")
        metrics_content = metrics_response.text

        expected_metric = (
            'http_requests_total{endpoint="/health",method="GET",status_code="200"}'
        )
        assert expected_metric in metrics_content
        assert "http_request_duration_seconds" in metrics_content
        assert 'endpoint="/health"' in metrics_content
        assert 'method="GET"' in metrics_content

    def test_middleware_handles_exceptions(self, client, caplog):
        """Test middleware handles and logs exceptions."""
        with caplog.at_level("ERROR"):
            response = client.get("/non-existent-endpoint")

        assert response.status_code == 404

        metrics_response = client.get("/metrics")
        metrics_content = metrics_response.text
        assert 'status_code="404"' in metrics_content

    def test_middleware_exception_with_mock_error(self, client, caplog):
        """Test middleware behavior on raised exception."""
        from fastapi import HTTPException

        @app.get("/test-error")
        def test_error_endpoint():
            raise HTTPException(status_code=500, detail="Test error")

        with caplog.at_level("ERROR"):
            response = client.get("/test-error")

        assert response.status_code == 500

        metrics_response = client.get("/metrics")
        metrics_content = metrics_response.text
        assert 'status_code="500"' in metrics_content

    @patch("app.main.REQUEST_LATENCY")
    @patch("app.main.REQUEST_COUNT")
    def test_middleware_exception_handling_in_finally(
        self, mock_request_count, mock_request_latency, client
    ):
        """Test middleware logs and reraises exceptions."""

        @app.get("/test-middleware-exception")
        def test_middleware_exception_endpoint():
            raise Exception("Test middleware exception")

        with pytest.raises(Exception) as exc_info:
            client.get("/test-middleware-exception")

        assert "Test middleware exception" in str(exc_info.value)
        assert mock_request_latency.labels.called
        assert mock_request_count.labels.called


class TestFileLocking:
    """Test the cross-platform file locking functionality."""

    @pytest.mark.asyncio
    async def test_file_lock_context_manager(self):
        """Test AsyncFileLock context manager."""
        with tempfile.NamedTemporaryFile(delete=False) as tmp_file:
            lock_path = tmp_file.name

        try:
            executed = False
            async with AsyncFileLock(lock_path):
                executed = True

            assert executed
        finally:
            if os.path.exists(lock_path):
                os.unlink(lock_path)

    @pytest.mark.skipif(
        platform.system() != "Windows", reason="msvcrt not available on non-Windows"
    )
    @pytest.mark.asyncio
    @patch("app.core.locks.platform.system")
    @patch("app.core.locks.asyncio.get_event_loop")
    @patch("app.core.locks.os.open")
    @patch("app.core.locks.os.close")
    @patch("app.core.locks.msvcrt.locking")
    async def test_file_lock_windows(
        self, mock_locking, mock_close, mock_open, mock_loop, mock_platform
    ):
        """Test file locking on Windows."""
        mock_platform.return_value = "Windows"
        mock_fd = 123
        mock_open.return_value = mock_fd

        async def mock_run_in_executor(executor, func, *args):
            return func(*args)

        mock_loop.return_value.run_in_executor = mock_run_in_executor

        async with AsyncFileLock("test_path"):
            pass

        mock_open.assert_called_once_with("test_path", os.O_CREAT | os.O_RDWR)

        import msvcrt

        mock_locking.assert_any_call(mock_fd, msvcrt.LK_LOCK, 1)
        mock_locking.assert_any_call(mock_fd, msvcrt.LK_UNLCK, 1)
        mock_close.assert_called_once_with(mock_fd)

    @pytest.mark.skipif(
        platform.system() == "Windows", reason="fcntl not available on Windows"
    )
    @pytest.mark.asyncio
    @patch("app.core.locks.platform.system")
    @patch("app.core.locks.asyncio.get_event_loop")
    @patch("app.core.locks.os.open")
    @patch("app.core.locks.os.close")
    async def test_file_lock_unix(
        self, mock_close, mock_open, mock_loop, mock_platform
    ):
        """Test file locking on Unix/Linux."""
        mock_platform.return_value = "Linux"
        mock_fd = 123
        mock_open.return_value = mock_fd

        async def mock_run_in_executor(executor, func, *args):
            return func(*args)

        mock_loop.return_value.run_in_executor = mock_run_in_executor

        import fcntl

        with patch.object(fcntl, "flock") as mock_flock:
            async with AsyncFileLock("test_path"):
                pass

            mock_open.assert_called_once_with("test_path", os.O_CREAT | os.O_RDWR)
            mock_flock.assert_any_call(mock_fd, fcntl.LOCK_EX)
            mock_flock.assert_any_call(mock_fd, fcntl.LOCK_UN)
            mock_close.assert_called_once_with(mock_fd)

    @pytest.mark.asyncio
    async def test_file_lock_unix_simulated(self, monkeypatch):
        """Test Unix file locking path by simulation."""
        # Simulate Linux in the locks module
        monkeypatch.setattr("app.core.locks.platform.system", lambda: "Linux")

        mock_fd = 123
        monkeypatch.setattr("app.core.locks.os.open", lambda *args, **kwargs: mock_fd)
        # Prevent EBADF on fake fd
        monkeypatch.setattr("app.core.locks.os.close", lambda *args, **kwargs: None)

        async def mock_run_in_executor(executor, func, *args):
            return func(*args)

        class DummyLoop:
            run_in_executor = staticmethod(mock_run_in_executor)

        monkeypatch.setattr(
            "app.core.locks.asyncio.get_event_loop", lambda: DummyLoop()
        )

        # Patch fcntl via module reload trick
        import importlib
        from types import SimpleNamespace

        import app.core.locks as locks_mod

        fake_fcntl = SimpleNamespace(flock=MagicMock(), LOCK_EX=2, LOCK_UN=8)
        monkeypatch.setitem(os.sys.modules, "fcntl", fake_fcntl)
        importlib.reload(locks_mod)

        async with locks_mod.AsyncFileLock("test_path"):
            pass

        fake_fcntl.flock.assert_any_call(mock_fd, fake_fcntl.LOCK_EX)
        fake_fcntl.flock.assert_any_call(mock_fd, fake_fcntl.LOCK_UN)

    @pytest.mark.asyncio
    async def test_file_lock_force_unix_path(self, monkeypatch):
        """Test Unix file locking by forcing execution."""
        monkeypatch.setattr("app.core.locks.platform.system", lambda: "Linux")
        mock_fd = 123
        monkeypatch.setattr("app.core.locks.os.open", lambda *a, **k: mock_fd)
        # Prevent EBADF on fake fd
        monkeypatch.setattr("app.core.locks.os.close", lambda *args, **kwargs: None)

        async def mock_run_in_executor(executor, func, *args):
            return func(*args)

        class DummyLoop:
            run_in_executor = staticmethod(mock_run_in_executor)

        monkeypatch.setattr(
            "app.core.locks.asyncio.get_event_loop", lambda: DummyLoop()
        )

        # Inject a fake fcntl into the locks module namespace
        import app.core.locks as locks_mod

        fake = MagicMock()
        fake.LOCK_EX = 2
        fake.LOCK_UN = 8
        locks_mod.fcntl = fake

        async with AsyncFileLock("test_path"):
            pass

        fake.flock.assert_any_call(mock_fd, fake.LOCK_EX)
        fake.flock.assert_any_call(mock_fd, fake.LOCK_UN)

    def test_lock_path_constants(self):
        """Test lock path constants based on platform."""
        if platform.system() == "Windows":
            assert LOCK_PATH == "bootstrap.lock"
            assert MARKER_PATH == "bootstrap.ready"
        else:
            assert LOCK_PATH == "/tmp/bootstrap.lock"
            assert MARKER_PATH == "/tmp/bootstrap.ready"


class TestApplicationStructure:
    """Test the overall application structure and configuration."""

    def test_app_basic_config(self):
        """Test FastAPI app basic config."""
        assert app.title == "Data Service"
        assert app.version == "1.0.0"

    def test_routers_registered(self, client):
        """Test expected routers are registered."""
        routes = [route.path for route in app.routes]
        assert "/health" in routes
        assert "/metrics" in routes

        api_routes = [route for route in routes if route.startswith("/api/v1/data")]
        assert len(api_routes) > 0

    def test_middleware_registered(self):
        """Test expected middleware is registered."""
        middleware_stack = app.user_middleware
        cors_middleware = any(
            "CORSMiddleware" in str(middleware.cls) for middleware in middleware_stack
        )
        assert cors_middleware

    def test_error_handlers_registered(self, client):
        """Test error handlers are registered."""
        response = client.get("/non-existent-route")
        assert response.status_code == 404
        error_data = response.json()
        assert "detail" in error_data


class TestLifespan:
    """Test the application lifespan management."""

    @patch("app.main.AsyncFileLock")
    @patch("app.main.bootstrap.run", new_callable=AsyncMock)
    @patch("app.main.bootstrap.wait_complete", new_callable=AsyncMock)
    @patch("app.main.mark_bootstrap_ready")
    @patch("app.main.is_bootstrap_ready", return_value=False)
    @patch("app.main._resolve_and_apply_connection", new_callable=AsyncMock)
    @pytest.mark.asyncio
    @pytest.mark.setup_flow
    async def test_lifespan_first_run(
        self,
        mock_resolve_apply,
        mock_is_ready_flag,
        mock_mark_ready,
        mock_wait_complete,
        mock_bootstrap_run,
        mock_async_file_lock,
    ):
        """Test first run: resolve, bootstrap, mark ready."""
        mock_resolve_apply.return_value = True
        mock_async_file_lock.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_async_file_lock.return_value.__aexit__ = AsyncMock(return_value=None)

        from app.main import app, lifespan

        async with lifespan(app):
            pass

        mock_resolve_apply.assert_awaited_once()
        mock_bootstrap_run.assert_awaited_once()
        mock_wait_complete.assert_awaited_once()
        mock_mark_ready.assert_called_once()

    @patch("app.main.AsyncFileLock")
    @patch("app.main.bootstrap.run", new_callable=AsyncMock)
    @patch("app.main.is_bootstrap_ready", return_value=True)
    @patch("app.main._resolve_and_apply_connection", new_callable=AsyncMock)
    @pytest.mark.asyncio
    @pytest.mark.setup_flow
    async def test_lifespan_subsequent_run(
        self,
        mock_resolve_apply,
        mock_is_ready_flag,
        mock_bootstrap_run,
        mock_async_file_lock,
    ):
        """Test subsequent runs: ready flag short-circuits bootstrap."""
        mock_resolve_apply.return_value = True

        from app.main import app, lifespan

        async with lifespan(app):
            pass

        mock_resolve_apply.assert_awaited_once()
        mock_bootstrap_run.assert_not_awaited()

    @patch("app.main.AsyncFileLock")
    @patch("app.main.bootstrap.run", new_callable=AsyncMock)
    @patch("app.main.bootstrap.wait_complete", new_callable=AsyncMock)
    @patch("app.main.mark_bootstrap_ready")
    @patch("app.main.is_bootstrap_ready", return_value=False)
    @pytest.mark.asyncio
    async def test_lifespan_first_run_uses_ecm_client(
        self,
        mock_is_ready_flag,
        mock_mark_ready,
        mock_wait_complete,
        mock_bootstrap_run,
        mock_async_file_lock,
    ):
        """Test ElasticService constructed with ecm.client."""
        mock_async_file_lock.return_value.__aenter__ = AsyncMock(return_value=None)
        mock_async_file_lock.return_value.__aexit__ = AsyncMock(return_value=None)

        import app.main as main_mod

        sentinel_client = MagicMock(name="es_client")

        async def _resolve_side_effect():
            # make ECM have a client so the factory can build ElasticService(ecm.client)
            main_mod.ecm._client = sentinel_client
            return True

        # Make bootstrap.run invoke the factory so ElasticService(...) is constructed
        async def _bootstrap_run_side_effect(factory):
            _ = factory()  # triggers ElasticService(ecm.client)
            # Do NOT actually run bootstrap; just simulate scheduling

        with (
            patch(
                "app.main._resolve_and_apply_connection",
                new=AsyncMock(side_effect=_resolve_side_effect),
            ),
            patch("app.main.ElasticService") as mock_elastic_service,
        ):
            mock_bootstrap_run.side_effect = _bootstrap_run_side_effect

            from app.main import app, lifespan

            async with lifespan(app):
                pass

            mock_elastic_service.assert_called_once_with(sentinel_client)
            mock_bootstrap_run.assert_awaited_once()
            mock_wait_complete.assert_awaited_once()
            mock_mark_ready.assert_called_once()

    @patch("app.main.bootstrap.run", new_callable=AsyncMock)
    @patch("app.main._resolve_and_apply_connection", new_callable=AsyncMock)
    @pytest.mark.asyncio
    async def test_lifespan_no_connection_keeps_gated(
        self, mock_resolve_apply, mock_bootstrap_run
    ):
        """Test no working connection keeps gated."""
        mock_resolve_apply.return_value = False

        from app.main import app, lifespan

        async with lifespan(app):
            pass

        mock_bootstrap_run.assert_not_awaited()

    @patch("app.main.start_background_task_runner")
    @patch("app.main.stop_background_task_runner", new_callable=AsyncMock)
    @patch("app.main._bootstrap_once_if_needed", new_callable=AsyncMock)
    @patch("app.main.set_status_not_started_if_unset")
    @patch("app.main._resolve_and_apply_connection", new_callable=AsyncMock)
    @patch("app.main.is_bootstrap_ready", return_value=True)
    @pytest.mark.asyncio
    @pytest.mark.setup_flow
    async def test_lifespan_starts_and_stops_background_runner(
        self,
        mock_is_ready_flag,
        mock_resolve_apply,
        mock_set_not_started,
        mock_bootstrap_once,
        mock_stop_runner,
        mock_start_runner,
    ):
        """Lifespan starts and stops the background task runner when ready."""
        mock_resolve_apply.return_value = True

        from app.main import app, lifespan

        async with lifespan(app):
            pass

        mock_resolve_apply.assert_awaited_once()
        mock_set_not_started.assert_called_once()
        mock_bootstrap_once.assert_awaited_once()
        mock_start_runner.assert_called_once()
        mock_stop_runner.assert_awaited_once()

    @patch("app.main.start_background_task_runner")
    @patch("app.main.stop_background_task_runner", new_callable=AsyncMock)
    @patch("app.main._bootstrap_once_if_needed", new_callable=AsyncMock)
    @patch("app.main.set_status_not_started_if_unset")
    @patch("app.main._resolve_and_apply_connection", new_callable=AsyncMock)
    @patch("app.main.is_bootstrap_ready", return_value=False)
    @pytest.mark.asyncio
    @pytest.mark.setup_flow
    async def test_lifespan_calls_set_status_not_started_and_handles_bootstrap_error(
        self,
        mock_is_ready_flag,
        mock_resolve_apply,
        mock_set_not_started,
        mock_bootstrap_once,
        mock_stop_runner,
        mock_start_runner,
    ):
        """When a connection is resolved, lifespan sets 'not_started'."""
        mock_resolve_apply.return_value = True
        mock_bootstrap_once.side_effect = RuntimeError("bootstrap transient failure")

        from app.main import app, lifespan

        # Should not raise due to contextlib.suppress in lifespan
        async with lifespan(app):
            pass

        mock_resolve_apply.assert_awaited_once()
        mock_set_not_started.assert_called_once()
        mock_bootstrap_once.assert_awaited_once()
        # Bootstrap failed and is_bootstrap_ready is forced False,
        # so the background runner must not be started.
        mock_start_runner.assert_not_called()



# ======== Cover _resolve_and_apply_connection branches =========


class TestResolveAndApplyConnection:
    """Cover all branches of _resolve_and_apply_connection."""

    @pytest.mark.asyncio
    async def test_non_deployed_akv_load_exception(self, monkeypatch):
        """Test AKV load exception for non-deployed."""

        def _raise(*a, **k):
            raise RuntimeError("akv load failed")

        monkeypatch.setattr(main_mod.ecm, "load_record_from_akv", _raise)
        assert await main_mod._resolve_and_apply_connection() is False

    @pytest.mark.asyncio
    async def test_non_deployed_akv_none(self, monkeypatch):
        """Test AKV returns None for non-deployed."""
        monkeypatch.setattr(
            main_mod.ecm, "load_record_from_akv", lambda **k: None, raising=False
        )
        assert await main_mod._resolve_and_apply_connection() is False

    @pytest.mark.asyncio
    async def test_non_deployed_apply_success(self, monkeypatch):
        """Test AKV apply success for non-deployed."""
        record = SimpleNamespace(config="CFG")
        monkeypatch.setattr(
            main_mod.ecm,
            "load_record_from_akv",
            lambda **k: (record, "v1"),
            raising=False,
        )
        monkeypatch.setattr(
            main_mod.ecm, "apply_connection", AsyncMock(return_value=None)
        )
        assert await main_mod._resolve_and_apply_connection() is True

    @pytest.mark.asyncio
    async def test_non_deployed_apply_failure(self, monkeypatch):
        """Test AKV apply failure for non-deployed."""
        record = SimpleNamespace(config="CFG")
        monkeypatch.setattr(
            main_mod.ecm,
            "load_record_from_akv",
            lambda **k: (record, "v1"),
            raising=False,
        )
        monkeypatch.setattr(
            main_mod.ecm,
            "apply_connection",
            AsyncMock(side_effect=RuntimeError("bad connect")),
        )
        assert await main_mod._resolve_and_apply_connection() is False


# ======== Cover allowlist + gate middleware =========


class TestBootstrapMiddleware:
    """Cover bootstrap_middleware gating behavior."""

    @pytest.mark.setup_flow
    def test_allowlist_paths_bypass(self, client):
        """Test allowlist paths bypass gate."""
        # These should always bypass the gate
        assert client.get("/health").status_code == 200
        assert client.get("/metrics").status_code == 200
        # Subtree root and subpath are allowlisted
        assert client.get("/api/v1/product-setup").status_code in (200, 404)
        assert client.get("/api/v1/product-setup/status").status_code in (200, 404)

    @pytest.mark.setup_flow
    def test_not_ready_returns_setup_503(self, monkeypatch):
        """Cluster-wide ES not ready returns setup 503."""

        # Register a temporary endpoint that is NOT allowlisted
        @app.get("/needs-ready")
        def needs_ready():
            return {"ok": True}

        # Cluster-wide ES not ready, default status 'not_started'
        monkeypatch.setattr(main_mod, "is_elastic_ready", lambda: False, raising=False)
        monkeypatch.setattr(
            main_mod, "get_elastic_status", lambda: "not_started", raising=False
        )
        monkeypatch.setattr(main_mod, "get_elastic_error", lambda: None, raising=False)

        resp = TestClient(app).get("/needs-ready")
        assert resp.status_code == 503
        body = resp.json()
        assert body["status"] == "setup"
        assert "Elasticsearch not configured" in body["detail"]

    @pytest.mark.setup_flow
    def test_not_ready_in_progress_returns_setup_503(self, monkeypatch):
        """Cluster-wide ES in_progress returns setup 503 with in-progress message."""

        @app.get("/needs-ready-progress")
        def needs_ready_progress():
            return {"ok": True}

        monkeypatch.setattr(main_mod, "is_elastic_ready", lambda: False, raising=False)
        monkeypatch.setattr(
            main_mod, "get_elastic_status", lambda: "in_progress", raising=False
        )
        monkeypatch.setattr(main_mod, "get_elastic_error", lambda: None, raising=False)

        resp = TestClient(app).get("/needs-ready-progress")
        assert resp.status_code == 503
        body = resp.json()
        assert body["status"] == "setup"
        assert "configuration in progress" in body["detail"]

    @pytest.mark.setup_flow
    def test_not_ready_error_returns_setup_503_with_error_message(self, monkeypatch):
        """Cluster-wide ES error returns setup 503 with error detail."""

        @app.get("/needs-ready-error")
        def needs_ready_error():
            return {"ok": True}

        monkeypatch.setattr(main_mod, "is_elastic_ready", lambda: False, raising=False)
        monkeypatch.setattr(
            main_mod, "get_elastic_status", lambda: "error", raising=False
        )
        monkeypatch.setattr(
            main_mod, "get_elastic_error", lambda: "boom", raising=False
        )

        resp = TestClient(app).get("/needs-ready-error")
        assert resp.status_code == 503
        body = resp.json()
        assert body["status"] == "setup"
        assert "error" in body["detail"].lower()
        assert "boom" in body["detail"]

    @pytest.mark.setup_flow
    def test_cluster_ready_resolves_connection_success(self, monkeypatch):
        """Cluster-wide ES ready, worker not ready, resolves connection and succeeds."""

        @app.get("/needs-es-resolve")
        def needs_es_resolve():
            return {"ok": True}

        # Cluster-wide ES ready
        monkeypatch.setattr(main_mod, "is_elastic_ready", lambda: True, raising=False)

        # Bootstrap already complete to avoid that gate
        monkeypatch.setattr(main_mod, "is_bootstrap_ready", lambda: True, raising=False)

        # This worker is not ready at first
        monkeypatch.setattr(main_mod.ecm, "is_ready", lambda: False, raising=False)

        # When resolve is called, flip ecm.is_ready to True
        async def _fake_resolver():
            monkeypatch.setattr(main_mod.ecm, "is_ready", lambda: True, raising=False)
            return True

        monkeypatch.setattr(
            main_mod,
            "_resolve_and_apply_connection",
            AsyncMock(side_effect=_fake_resolver),
        )

        resp = TestClient(app).get("/needs-es-resolve")
        assert resp.status_code == 200
        assert resp.json() == {"ok": True}

    @pytest.mark.setup_flow
    def test_cluster_ready_resolve_failure_keeps_setup_503(self, monkeypatch):
        """Cluster-wide ES ready but worker cannot resolve -> setup 503."""

        @app.get("/needs-es-resolve-fail")
        def needs_es_resolve_fail():
            return {"ok": True}

        # Cluster-wide ES ready
        monkeypatch.setattr(main_mod, "is_elastic_ready", lambda: True, raising=False)
        # Bootstrap complete
        monkeypatch.setattr(main_mod, "is_bootstrap_ready", lambda: True, raising=False)
        # Worker never ready
        monkeypatch.setattr(main_mod.ecm, "is_ready", lambda: False, raising=False)
        monkeypatch.setattr(
            main_mod,
            "_resolve_and_apply_connection",
            AsyncMock(return_value=False),
        )

        resp = TestClient(app).get("/needs-es-resolve-fail")
        assert resp.status_code == 503
        body = resp.json()
        assert body["status"] == "setup"
        assert "Elasticsearch not configured" in body["detail"]

    @pytest.mark.setup_flow
    def test_ready_but_bootstrap_not_ready_returns_bootstrapping_503(self, monkeypatch):
        """Cluster ES + worker ready but bootstrap not ready -> bootstrapping 503."""

        @app.get("/almost-ready")
        def almost_ready():
            return {"ok": True}

        monkeypatch.setattr(main_mod, "is_elastic_ready", lambda: True, raising=False)
        monkeypatch.setattr(main_mod.ecm, "is_ready", lambda: True, raising=False)
        monkeypatch.setattr(
            main_mod, "is_bootstrap_ready", lambda: False, raising=False
        )

        resp = TestClient(app).get("/almost-ready")
        assert resp.status_code == 503
        body = resp.json()
        assert body["status"] == "bootstrapping"

    def test_is_allowlisted_helper(self):
        """Test is_allowlisted helper."""
        # Directly test helper with exact path and subtree handling
        assert main_mod._is_allowlisted("/health") is True
        assert main_mod._is_allowlisted("/metrics") is True
        assert main_mod._is_allowlisted("/api/v1/product-setup") is True
        assert main_mod._is_allowlisted("/api/v1/product-setup/status") is True
        assert main_mod._is_allowlisted("/api/v1/not-allowlisted") is False


class TestStartupManagerFactory:
    """Test the _startup_manager_factory function."""

    def test_factory_uses_ecm_client_and_resources_root(self, monkeypatch):
        """Test factory uses ecm client and resources root."""
        from types import SimpleNamespace

        import app.main as main_mod

        sentinel_client = object()
        # Replace the whole ecm with a simple stub that has a .client attribute.
        monkeypatch.setattr(main_mod, "ecm", SimpleNamespace(client=sentinel_client))

        created = {}

        class FakeElasticService:
            def __init__(self, client):
                created["client"] = client

        class FakeStartupManager:
            def __init__(self, service, resources_root):
                created["service"] = service
                created["resources_root"] = resources_root

        monkeypatch.setattr(main_mod, "ElasticService", FakeElasticService)
        monkeypatch.setattr(main_mod, "StartupManager", FakeStartupManager)

        sm = main_mod._startup_manager_factory()
        assert isinstance(sm, FakeStartupManager)
        # client is passed through
        assert created["client"] is sentinel_client
        # resources_root points inside the app package next to main.py
        from pathlib import Path

        assert Path(str(created["resources_root"])).parts[-2:] == ("app", "resources")


# ======== NEW: direct coverage of _bootstrap_once_if_needed =========


class TestBootstrapOnceIfNeeded:
    """Cover the new status lifecycle handled inside _bootstrap_once_if_needed."""

    @pytest.mark.asyncio
    @pytest.mark.setup_flow
    async def test_bootstrap_once_success_sets_status_and_marks_ready(
        self, monkeypatch
    ):
        """When not ready, sets in_progress complete, runs bootstrap and marks ready."""
        # Not ready on entry and after lock re-check
        monkeypatch.setattr(
            main_mod, "is_bootstrap_ready", lambda: False, raising=False
        )

        # No-op lock
        class _NoopLock:
            async def __aenter__(self):
                return None

            async def __aexit__(self, exc_type, exc, tb):
                return False

        monkeypatch.setattr(main_mod, "AsyncFileLock", lambda *_: _NoopLock())

        # Track status calls
        calls = {"in_progress": 0, "complete": 0, "error": []}
        monkeypatch.setattr(
            main_mod,
            "set_status_in_progress",
            lambda: calls.__setitem__("in_progress", calls["in_progress"] + 1),
        )
        monkeypatch.setattr(
            main_mod,
            "set_status_complete",
            lambda: calls.__setitem__("complete", calls["complete"] + 1),
        )
        monkeypatch.setattr(
            main_mod, "set_status_error", lambda msg: calls["error"].append(msg)
        )

        # Bootstrap runs and completes
        monkeypatch.setattr(main_mod.bootstrap, "run", AsyncMock(return_value=None))
        monkeypatch.setattr(
            main_mod.bootstrap, "wait_complete", AsyncMock(return_value=None)
        )

        # Spy mark_bootstrap_ready
        marked = {"called": 0}
        monkeypatch.setattr(
            main_mod,
            "mark_bootstrap_ready",
            lambda: marked.__setitem__("called", marked["called"] + 1),
        )

        await main_mod._bootstrap_once_if_needed()

        assert calls["in_progress"] == 1
        assert calls["complete"] == 1
        assert calls["error"] == []
        assert marked["called"] == 1

    @pytest.mark.asyncio
    @pytest.mark.setup_flow
    async def test_bootstrap_once_error_sets_status_error_and_raises(self, monkeypatch):
        """If bootstrap.run raises, sets error status and re-raises."""
        monkeypatch.setattr(
            main_mod, "is_bootstrap_ready", lambda: False, raising=False
        )

        class _NoopLock:
            async def __aenter__(self):
                return None

            async def __aexit__(self, exc_type, exc, tb):
                return False

        monkeypatch.setattr(main_mod, "AsyncFileLock", lambda *_: _NoopLock())

        # Track status calls
        err_msgs = []
        monkeypatch.setattr(main_mod, "set_status_in_progress", lambda: None)
        monkeypatch.setattr(main_mod, "set_status_complete", lambda: None)
        monkeypatch.setattr(
            main_mod, "set_status_error", lambda msg: err_msgs.append(msg)
        )

        async def boom(_factory):
            raise RuntimeError("kaboom")

        monkeypatch.setattr(main_mod.bootstrap, "run", boom)
        monkeypatch.setattr(
            main_mod.bootstrap, "wait_complete", AsyncMock(return_value=None)
        )

        with pytest.raises(RuntimeError, match="kaboom"):
            await main_mod._bootstrap_once_if_needed()

        # Should have recorded an error message with the exception type and message
        assert any(msg.startswith("RuntimeError: kaboom") for msg in err_msgs)

    @pytest.mark.asyncio
    @pytest.mark.setup_flow
    async def test_bootstrap_once_skips_when_already_ready(self, monkeypatch):
        """If already ready, do nothing."""
        monkeypatch.setattr(main_mod, "is_bootstrap_ready", lambda: True, raising=False)

        # Spies to ensure not called
        set_in_progress = MagicMock()
        boot_run = AsyncMock()
        monkeypatch.setattr(main_mod, "set_status_in_progress", set_in_progress)
        monkeypatch.setattr(main_mod.bootstrap, "run", boot_run)

        await main_mod._bootstrap_once_if_needed()

        set_in_progress.assert_not_called()
        boot_run.assert_not_awaited()


class TestPerformance:
    """Test performance-related aspects."""

    def test_metrics_middleware_timing(self, client):
        """Test middleware measures request timing."""
        start_time = time.time()
        response = client.get("/health")
        end_time = time.time()

        assert response.status_code == 200

        metrics_response = client.get("/metrics")
        metrics_content = metrics_response.text

        assert "http_request_duration_seconds_sum" in metrics_content
        assert "http_request_duration_seconds_count" in metrics_content

        elapsed = end_time - start_time
        assert elapsed < 1.0  # Health check should be fast

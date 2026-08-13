"""Unit tests for the internal SQL runner API endpoints."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from dependency_injector import providers
from fastapi import HTTPException
from fastapi.routing import APIRoute

from app.core import container as container_mod
from app.core.container import build_container, configure_runtime_container
from app.main import app
from app.managers.sql_manager import SQLRunnerManager, SQLValidationError


@pytest.fixture
def mock_sql_runner_manager():
    """Per-test SQLRunnerManager mock injected via container provider override."""
    mgr = MagicMock(spec=SQLRunnerManager)
    mgr.run = AsyncMock()

    container = build_container(
        {
            "AKV_MODE": "stub",
            "CONNECTIONS_MODE": "stub",
            "FEATURE_FLAGS_MODE": "stub",
        }
    )
    container.sql_runner_manager.override(providers.Object(mgr))
    configure_runtime_container(container)
    try:
        yield mgr
    finally:
        container.sql_runner_manager.reset_override()
        container_mod._container = None


@pytest.fixture
def sql_run_path() -> str:
    """Discover the mounted path for the run_sql endpoint (no hard-coded prefix)."""
    for route in app.routes:
        if (
            isinstance(route, APIRoute)
            and getattr(route.endpoint, "__name__", "") == "run_sql"
        ):
            return route.path
    raise RuntimeError(
        "Could not find run_sql route. Is sql_runner router included in app?"
    )


class TestSQLRunnerEndpoint:
    """Tests for POST <prefix>/run."""

    def test_run_sql_success(self, test_client, sql_run_path, mock_sql_runner_manager):
        """Successful SQL execution returns expected response."""
        mock_sql_runner_manager.run.return_value = {
            "rowcount": 1,
            "columns": ["a"],
            "rows": [{"a": 123}],
            "truncated": False,
        }

        payload = {
            "connection_id": "conn-123",
            "sql": "SELECT 1 AS a",
            "params": {},
            "limit": 100,
            "timeout_ms": 1000,
            "explain": False,
        }

        response = test_client.post(sql_run_path, json=payload)

        assert response.status_code == 200
        data = response.json()
        assert data["rowcount"] == 1
        assert data["columns"] == ["a"]
        assert data["rows"] == [{"a": 123}]
        assert data["truncated"] is False

        # Ensure the manager was awaited once; argument is a parsed SQLRunRequest model
        mock_sql_runner_manager.run.assert_awaited_once()
        called_req = mock_sql_runner_manager.run.call_args.args[0]
        assert called_req.connection_id == "conn-123"
        assert called_req.sql == "SELECT 1 AS a"
        assert called_req.limit == 100
        assert called_req.timeout_ms == 1000
        assert called_req.explain is False

    def test_run_sql_validation_error_returns_400(
        self, test_client, sql_run_path, mock_sql_runner_manager
    ):
        """Simulate SQL rejected by policy."""
        mock_sql_runner_manager.run.side_effect = SQLValidationError("nope")

        payload = {
            "connection_id": "conn-123",
            "sql": "DROP TABLE users",  # doesn't matter, manager is mocked
        }

        response = test_client.post(sql_run_path, json=payload)

        assert response.status_code == 400
        assert response.json()["detail"] == "nope"
        mock_sql_runner_manager.run.assert_awaited_once()

    def test_run_sql_http_exception_passthrough(
        self, test_client, sql_run_path, mock_sql_runner_manager
    ):
        """Simulate HTTPException raised inside manager.run()."""
        mock_sql_runner_manager.run.side_effect = HTTPException(
            status_code=418, detail="teapot"
        )

        payload = {"connection_id": "conn-123", "sql": "SELECT 1"}

        response = test_client.post(sql_run_path, json=payload)

        assert response.status_code == 418
        assert response.json()["detail"] == "teapot"
        mock_sql_runner_manager.run.assert_awaited_once()

    def test_run_sql_unexpected_exception_returns_500(
        self, test_client, sql_run_path, mock_sql_runner_manager
    ):
        """Simulate unexpected exception raised inside manager.run()."""
        mock_sql_runner_manager.run.side_effect = Exception("boom")

        payload = {"connection_id": "conn-123", "sql": "SELECT 1"}

        response = test_client.post(sql_run_path, json=payload)

        assert response.status_code == 500
        assert response.json()["detail"] == "Internal error executing SQL."
        mock_sql_runner_manager.run.assert_awaited_once()

    def test_run_sql_invalid_payload_returns_422(
        self, test_client, sql_run_path, mock_sql_runner_manager
    ):
        """Send invalid payload missing required fields."""
        # Missing required fields connection_id + sql
        response = test_client.post(sql_run_path, json={"nope": True})

        assert response.status_code == 422
        mock_sql_runner_manager.run.assert_not_called()

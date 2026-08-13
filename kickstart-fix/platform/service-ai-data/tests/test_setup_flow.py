"""Tests for setup flow gating and lifespan behavior."""

from unittest.mock import AsyncMock, patch

import pytest

import app.main as main_mod
from app.main import app


@pytest.mark.setup_flow
def test_setup_gate_blocks_data_when_not_configured(test_client, monkeypatch):
    """Data endpoints are blocked when ES is not configured."""
    # Cluster-wide ES not ready, per-process ES not ready, bootstrap not ready
    monkeypatch.setattr(main_mod, "is_elastic_ready", lambda: False)
    monkeypatch.setattr(main_mod.ecm, "is_ready", lambda: False)
    monkeypatch.setattr(main_mod, "is_bootstrap_ready", lambda: False)

    resp = test_client.get("/api/v1/data/anything")
    assert resp.status_code == 503
    assert resp.json().get("status") == "setup"


@pytest.mark.setup_flow
def test_non_data_routes_blocked_by_setup_gate(test_client, monkeypatch):
    """Non-allowlisted, non-data routes are also gated in current app behavior."""
    monkeypatch.setattr(main_mod, "is_elastic_ready", lambda: False)
    monkeypatch.setattr(main_mod.ecm, "is_ready", lambda: False)
    monkeypatch.setattr(main_mod, "is_bootstrap_ready", lambda: False)

    # Force cluster-wide ES status to 'not_started' so we get the 'not configured' message # noqa
    monkeypatch.setattr(main_mod, "get_elastic_status", lambda: "not_started")
    monkeypatch.setattr(main_mod, "get_elastic_error", lambda: None)

    # Unknown route is NOT on allowlist; middleware returns 503.
    resp = test_client.get("/does-not-exist")
    assert resp.status_code == 503
    body = resp.json()
    assert body.get("status") == "setup"
    assert "Elasticsearch not configured" in body.get("detail", "")


@pytest.mark.setup_flow
def test_bootstrap_gate_blocks_data_until_complete(test_client, monkeypatch):
    """After ES is configured, data stays gated until bootstrap completes."""
    # Cluster-wide ES ready, per-process ES ready, but bootstrap not ready
    monkeypatch.setattr(main_mod, "is_elastic_ready", lambda: True)
    monkeypatch.setattr(main_mod.ecm, "is_ready", lambda: True)
    monkeypatch.setattr(main_mod, "is_bootstrap_ready", lambda: False)

    resp = test_client.get("/api/v1/data/indices")
    assert resp.status_code == 503
    # Now that ES is ready, the gate should be in the 'bootstrapping' state
    assert resp.json()["status"] == "bootstrapping"


@pytest.mark.setup_flow
def test_data_requests_flow_when_ready_and_bootstrapped(test_client, monkeypatch):
    """Once ES is ready and bootstrap complete, data paths are no longer gated."""
    # All gates open: cluster ES ready, per-process ES ready, bootstrap complete
    monkeypatch.setattr(main_mod, "is_elastic_ready", lambda: True)
    monkeypatch.setattr(main_mod.ecm, "is_ready", lambda: True)
    monkeypatch.setattr(main_mod, "is_bootstrap_ready", lambda: True)

    # Use a non-existent data route to verify we pass gating and hit 404.
    resp = test_client.get("/api/v1/data/not-a-real-route")
    assert resp.status_code == 404


@patch("app.main.AsyncFileLock")
@patch("app.main.bootstrap.run", new_callable=AsyncMock)
@patch("app.main.bootstrap.wait_complete", new_callable=AsyncMock)
@patch("app.main.mark_bootstrap_ready")
@patch("app.main.is_bootstrap_ready", return_value=False)
@patch("app.main._resolve_and_apply_connection", new_callable=AsyncMock)
@pytest.mark.asyncio
@pytest.mark.setup_flow
async def test_lifespan_first_run_invokes_controller(
    mock_resolve_apply,
    mock_is_ready_flag,
    mock_mark_ready,
    mock_wait_complete,
    mock_bootstrap_run,
    mock_async_file_lock,
):
    """First run: resolve connection, run bootstrap, wait, mark READY."""
    mock_resolve_apply.return_value = True
    mock_async_file_lock.return_value.__aenter__ = AsyncMock(return_value=None)
    mock_async_file_lock.return_value.__aexit__ = AsyncMock(return_value=None)

    from app.main import lifespan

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
async def test_lifespan_subsequent_run_calls_controller_once(
    mock_resolve_apply,
    mock_is_ready_flag,
    mock_bootstrap_run,
    mock_async_file_lock,
):
    """Subsequent runs: READY flag short-circuits bootstrap."""
    mock_resolve_apply.return_value = True
    mock_async_file_lock.return_value.__aenter__ = AsyncMock(return_value=None)
    mock_async_file_lock.return_value.__aexit__ = AsyncMock(return_value=None)

    from app.main import lifespan

    async with lifespan(app):
        pass

    mock_resolve_apply.assert_awaited_once()
    mock_bootstrap_run.assert_not_awaited()

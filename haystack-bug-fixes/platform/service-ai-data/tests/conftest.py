"""Fixtures for testing FastAPI application with ElasticService."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import get_data_manager
from app.main import app
from app.managers.data_manager import DataManager


@pytest.fixture(autouse=True)
def setup_bootstrap_complete(monkeypatch, request):
    """Ensure the service appears 'ready' for most tests.

    - Force ecm.is_ready() -> True (per-process ES client ready).
    - Force is_elastic_ready() -> True (cluster ES ready).
    - Force is_bootstrap_ready() -> True (cluster bootstrap complete).

    Tests that want to exercise setup/bootstrapping gates should use
    @pytest.mark.setup_flow to opt out and control gating themselves.
    """
    import app.main as main_mod

    monkeypatch.setattr(main_mod, "init_redis_runtime", AsyncMock(return_value=None))
    monkeypatch.setattr(main_mod, "close_redis_runtime", AsyncMock(return_value=None))
    monkeypatch.setattr(
        main_mod,
        "set_elastic_status_not_started_if_unset",
        AsyncMock(return_value=None),
    )
    monkeypatch.setattr(
        main_mod, "set_status_not_started_if_unset", AsyncMock(return_value=None)
    )
    monkeypatch.setattr(main_mod, "start_background_task_runner", lambda: None)
    monkeypatch.setattr(
        main_mod, "stop_background_task_runner", AsyncMock(return_value=None)
    )

    if request.node.get_closest_marker("setup_flow"):
        # Let the test fully control gating
        yield
        return

    # 1) Force ES configured (per-process)
    orig_is_ready = main_mod.ecm.is_ready
    monkeypatch.setattr(main_mod.ecm, "is_ready", lambda: True)

    # 2) Force cluster-wide ES ready (lockfile-based)
    if hasattr(main_mod, "is_elastic_ready"):
        orig_is_elastic_ready = main_mod.is_elastic_ready
        monkeypatch.setattr(main_mod, "is_elastic_ready", AsyncMock(return_value=True))
    else:
        orig_is_elastic_ready = None

    # 3) Force bootstrap 'ready' check used by middleware
    if hasattr(main_mod, "is_bootstrap_ready"):
        orig_is_bootstrap_ready = main_mod.is_bootstrap_ready
        monkeypatch.setattr(
            main_mod, "is_bootstrap_ready", AsyncMock(return_value=True)
        )
    else:
        orig_is_bootstrap_ready = None

    try:
        yield
    finally:
        # Restore patched attributes so setup_flow tests can control them
        main_mod.ecm.is_ready = orig_is_ready
        if orig_is_elastic_ready is not None:
            main_mod.is_elastic_ready = orig_is_elastic_ready
        if orig_is_bootstrap_ready is not None:
            main_mod.is_bootstrap_ready = orig_is_bootstrap_ready


@pytest.fixture(scope="module")
def test_client():
    """FastAPI test client."""
    return TestClient(app)


@pytest.fixture(autouse=True)
def default_data_manager_override():
    """Provide a default DataManager-like override for all tests.

    Tests that install `mock_data_manager` will replace this override.
    """

    class _NoOpDM:
        pass

    app.dependency_overrides[get_data_manager] = lambda: _NoOpDM()
    try:
        yield
    finally:
        app.dependency_overrides.pop(get_data_manager, None)


@pytest.fixture
def mock_data_manager():
    """Per-test DataManager mock injected via FastAPI dependency override."""
    dm = MagicMock(spec=DataManager)
    app.dependency_overrides[get_data_manager] = lambda: dm
    try:
        yield dm
    finally:
        app.dependency_overrides.pop(get_data_manager, None)

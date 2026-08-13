# tests/test_api/test_elastic.py
"""Unit tests for the product-setup (Elastic) API endpoints."""

import os
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException

from app.api.dependencies import get_akv_service
from app.main import app


@pytest.fixture(autouse=True)
def patch_elastic_module(monkeypatch):
    """Patch objects on the elastic router module for all tests."""
    import app.api.v1.endpoints.elastic as elastic_mod

    # Ensure apply is allowed by default; tests can override per-case
    monkeypatch.setattr(
        elastic_mod.settings, "USE_DEPLOYED_ELASTICSEARCH", False, raising=False
    )
    # Default bootstrap status fields for /status; tests can override
    monkeypatch.setattr(
        elastic_mod, "get_bootstrap_status", lambda: "complete", raising=False
    )
    monkeypatch.setattr(elastic_mod, "get_bootstrap_error", lambda: None, raising=False)

    # Provide module ref to tests if needed
    return elastic_mod


@pytest.fixture
def mock_ecm(monkeypatch, patch_elastic_module):
    """Mock the ElasticConnectionManager used by the router."""
    elastic_mod = patch_elastic_module

    ecm = MagicMock()
    ecm.is_ready.return_value = False
    ecm.config = None
    ecm.client = MagicMock()
    ecm.test_connection = AsyncMock()
    ecm.apply_connection = AsyncMock()
    ecm.load_record_from_akv = MagicMock()
    ecm.save_record_to_akv = MagicMock()
    # New helper used by /status
    ecm.get_secret_text = MagicMock(return_value=None)

    monkeypatch.setattr(elastic_mod, "ecm", ecm)
    return ecm


@pytest.fixture
def mock_bootstrap(monkeypatch, patch_elastic_module):
    """Mock the BootstrapController used by the router."""
    elastic_mod = patch_elastic_module
    bootstrap = MagicMock()
    bootstrap.run = AsyncMock()
    # wait_complete is no longer called by /config/apply, but leave here for safety
    bootstrap.wait_complete = AsyncMock()
    monkeypatch.setattr(elastic_mod, "bootstrap", bootstrap)
    return bootstrap


@pytest.fixture
def mock_akv():
    """Mock AKVService for DI override (kept for compatibility if needed elsewhere)."""
    akv = MagicMock()
    akv.save_config = AsyncMock()
    return akv


@pytest.fixture
def akv_override(mock_akv):
    """Override get_akv_service with a mock for this test."""
    app.dependency_overrides[get_akv_service] = lambda: mock_akv
    try:
        yield
    finally:
        app.dependency_overrides.pop(get_akv_service, None)


@pytest.fixture(autouse=True)
def mock_bootstrap_ready(monkeypatch, tmp_path):
    """Force bootstrap_ready=True deterministically for tests that need it."""
    from app.core import bootstrap_state as bs

    marker = tmp_path / "bootstrap.ready"
    marker.write_text("ok")

    # Point the ready path to our temp file
    monkeypatch.setattr(bs, "BOOTSTRAP_READY_PATH", str(marker), raising=False)

    # Also guard against code using os.path.exists directly with the original path
    original_exists = os.path.exists

    def _exists(path):
        if path == str(marker):
            return True
        return original_exists(path)

    monkeypatch.setattr(os.path, "exists", _exists)

    yield


# ---------- helpers ----------


class _NoopAsyncLock:
    def __init__(self, *args, **kwargs):
        # accept any signature like the real AsyncFileLock(path)
        pass

    async def __aenter__(self):
        return None

    async def __aexit__(self, exc_type, exc, tb):
        return False


def _mk_cfg(hosts=("http://localhost:9200",), **overrides):
    """Small helper to make a cfg-like object with fields the API sanitizes."""
    d = dict(
        hosts=list(hosts),
        basic_user=overrides.get("basic_user", "u"),
        ca_certs=overrides.get("ca_certs"),
        verify_certs=overrides.get("verify_certs", True),
        request_timeout=overrides.get("request_timeout", 1.0),
    )
    return SimpleNamespace(**d)


# ---------- /status ----------


def test_status_ready_with_hosts(test_client, mock_ecm):
    """Returns readiness and non-secret hosts when configured."""
    mock_ecm.is_ready.return_value = True
    mock_ecm.config = SimpleNamespace(hosts=["http://localhost:9200"])
    # New field from AKV; stub it so response is deterministic
    mock_ecm.get_secret_text.return_value = None

    resp = test_client.get("/api/v1/product-setup/status")
    assert resp.status_code == 200
    assert resp.json() == {
        "elastic_connected": True,
        "on_prem": True,
        "has_config": True,
        "hosts": ["http://localhost:9200"],
        "bootstrap_status": "complete",
        "bootstrap_error": None,
        "egress_ip": None,
    }


def test_status_not_ready_no_config(test_client, mock_ecm):
    """Returns not-ready and empty hosts when not configured."""
    mock_ecm.is_ready.return_value = False
    mock_ecm.config = None
    # New field from AKV; stub it so response is deterministic
    mock_ecm.get_secret_text.return_value = None

    resp = test_client.get("/api/v1/product-setup/status")
    assert resp.status_code == 200
    assert resp.json() == {
        "elastic_connected": False,
        "on_prem": True,
        "has_config": False,
        "hosts": [],
        "bootstrap_status": "complete",
        "bootstrap_error": None,
        "egress_ip": None,
    }


def test_status_elastic_deployed_true(test_client, patch_elastic_module, mock_ecm):
    """Reflects settings.USE_DEPLOYED_ELASTICSEARCH=True."""
    patch_elastic_module.settings.USE_DEPLOYED_ELASTICSEARCH = True
    mock_ecm.is_ready.return_value = False
    mock_ecm.config = None
    resp = test_client.get("/api/v1/product-setup/status")
    assert resp.status_code == 200
    assert resp.json()["on_prem"] is False


def test_status_includes_egress_ip_value(test_client, mock_ecm, patch_elastic_module):
    """If AKV has platform-aks-egress-ip, expose it."""
    mock_ecm.is_ready.return_value = True
    mock_ecm.config = SimpleNamespace(hosts=["http://localhost:9200"])
    mock_ecm.get_secret_text.return_value = "52.160.10.10"

    # Flip on-prem to False to also assert that flag
    patch_elastic_module.settings.USE_DEPLOYED_ELASTICSEARCH = True

    resp = test_client.get("/api/v1/product-setup/status")
    assert resp.status_code == 200
    body = resp.json()
    assert body["egress_ip"] == "52.160.10.10"
    assert body["on_prem"] is False
    assert body["bootstrap_status"] == "complete"


def test_status_akv_failure_returns_null(test_client, mock_ecm, caplog):
    """If AKV call fails, we return egress_ip=None and log a warning."""

    def _boom(*a, **k):
        raise RuntimeError("akv boom")

    mock_ecm.get_secret_text.side_effect = _boom

    with caplog.at_level("WARNING"):
        resp = test_client.get("/api/v1/product-setup/status")

    assert resp.status_code == 200
    body = resp.json()
    assert body["egress_ip"] is None
    assert body["bootstrap_status"] == "complete"
    assert any(
        "AKV read failed for platform-aks-egress-ip" in r.message
        for r in caplog.records
    )


# ---------- /config (GET) ----------


def test_config_get_prefers_akv(test_client, mock_ecm):
    """When AKV has a record, return sanitized AKV source."""
    rec = SimpleNamespace(
        admin_email="ops@example.com",
        config=_mk_cfg(
            hosts=("http://akv:9200",), basic_user="akv_user", request_timeout=2.5
        ),
    )
    mock_ecm.load_record_from_akv.return_value = (rec, "v42")

    resp = test_client.get("/api/v1/product-setup/config")
    assert resp.status_code == 200
    body = resp.json()
    assert body["source"] == "akv"
    assert body["secret_version"] == "v42"
    assert body["admin_email"] == "ops@example.com"
    assert body["config"] == {
        "hosts": ["http://akv:9200"],
        "basic_user": "akv_user",
        "ca_certs": None,
        "verify_certs": True,
        "request_timeout": 2.5,
    }


def test_config_get_runtime_fallback_on_akv_error(test_client, mock_ecm):
    """If AKV load raises, fall back to runtime config."""
    mock_ecm.load_record_from_akv.side_effect = RuntimeError("akv bad")
    mock_ecm.config = _mk_cfg(hosts=("http://runtime:9200",), basic_user="rt")

    resp = test_client.get("/api/v1/product-setup/config")
    assert resp.status_code == 200
    body = resp.json()
    assert body["source"] == "runtime"
    assert body["admin_email"] is None
    assert body["config"]["hosts"] == ["http://runtime:9200"]
    assert body["config"]["basic_user"] == "rt"


def test_config_get_404_when_nowhere(test_client, mock_ecm):
    """404 when neither AKV nor runtime has config."""
    mock_ecm.load_record_from_akv.return_value = None
    mock_ecm.config = None

    resp = test_client.get("/api/v1/product-setup/config")
    assert resp.status_code == 404
    assert resp.json()["detail"] == "No configuration available"


# ---------- /config/test (POST) ----------


def test_config_test_ok(test_client, mock_ecm):
    """Returns 200 when ECM.test_connection reports ok."""
    mock_ecm.test_connection = AsyncMock(return_value={"ok": True})
    resp = test_client.post(
        "/api/v1/product-setup/config/test",
        json={
            "config": {
                "hosts": ["http://localhost:9200"],
                "basic_user": "u",
                "basic_pass": "p",
            },
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 200
    assert resp.json() == {"ok": True}


def test_config_test_ping_false_returns_400(test_client, mock_ecm):
    """Returns 400 when ECM.test_connection ok=False."""
    mock_ecm.test_connection = AsyncMock(return_value={"ok": False})
    resp = test_client.post(
        "/api/v1/product-setup/config/test",
        json={
            "config": {"hosts": ["http://example:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 400


def test_config_test_exception_returns_400(test_client, mock_ecm):
    """Returns 400 when ECM.test_connection raises generic exception."""
    mock_ecm.test_connection = AsyncMock(side_effect=ValueError("invalid"))
    resp = test_client.post(
        "/api/v1/product-setup/config/test",
        json={
            "config": {"hosts": ["http://bad:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 400


def test_config_test_http_exception_propagates(test_client, mock_ecm):
    """If ECM raises HTTPException, the endpoint re-raises it unchanged."""
    mock_ecm.test_connection = AsyncMock(
        side_effect=HTTPException(status_code=418, detail="teapot")
    )
    resp = test_client.post(
        "/api/v1/product-setup/config/test",
        json={
            "config": {"hosts": ["http://bad:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 418
    assert resp.json()["detail"] == "teapot"


# ---------- /config/apply (POST) ----------


def test_config_apply_success_runs_bootstrap_when_needed(
    test_client,
    mock_ecm,
    mock_bootstrap,
    akv_override,
    patch_elastic_module,
    monkeypatch,
):
    """On success and bootstrap not ready, apply + persist + trigger bootstrap."""
    # Force mode and "not ready" so the bootstrap block is executed
    patch_elastic_module.settings.USE_DEPLOYED_ELASTICSEARCH = False
    monkeypatch.setattr(
        patch_elastic_module, "is_bootstrap_ready", lambda: False, raising=False
    )
    # Make the lock a no-op
    monkeypatch.setattr(
        patch_elastic_module, "AsyncFileLock", _NoopAsyncLock, raising=False
    )
    # Success path
    mock_ecm.apply_connection = AsyncMock(return_value=None)
    mock_bootstrap.run = AsyncMock(return_value=None)

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 200
    mock_ecm.apply_connection.assert_awaited()
    mock_ecm.save_record_to_akv.assert_called()  # best-effort persist
    mock_bootstrap.run.assert_awaited()  # triggered, but not waited


def test_config_apply_disallowed_mode_returns_400(test_client, patch_elastic_module):
    """Returns 400 when USE_DEPLOYED_ELASTICSEARCH is true."""
    patch_elastic_module.settings.USE_DEPLOYED_ELASTICSEARCH = True

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 400


def test_config_apply_ecm_failure_returns_400(
    test_client, mock_ecm, patch_elastic_module
):
    """Returns 400 when ECM.apply_connection fails."""
    patch_elastic_module.settings.USE_DEPLOYED_ELASTICSEARCH = False
    mock_ecm.apply_connection = AsyncMock(side_effect=RuntimeError("bad config"))

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 400


def test_config_apply_bootstrap_failure_returns_500(
    test_client, mock_ecm, mock_bootstrap, patch_elastic_module, monkeypatch
):
    """If bootstrap.run raises and bootstrap is needed, return 500."""
    patch_elastic_module.settings.USE_DEPLOYED_ELASTICSEARCH = False
    # Force bootstrap branch to execute
    monkeypatch.setattr(
        patch_elastic_module, "is_bootstrap_ready", lambda: False, raising=False
    )
    monkeypatch.setattr(
        patch_elastic_module, "AsyncFileLock", _NoopAsyncLock, raising=False
    )
    mock_ecm.apply_connection = AsyncMock(return_value=None)
    mock_bootstrap.run = AsyncMock(side_effect=RuntimeError("bootstrap failed"))

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 500
    assert resp.json()["detail"] == "Bootstrap failed after applying config"


def test_config_apply_success_when_already_ready_skips_bootstrap(
    test_client, mock_ecm, mock_bootstrap, patch_elastic_module, monkeypatch
):
    """When already marked ready bootstrap is skipped but endpoint still returns 200."""
    patch_elastic_module.settings.USE_DEPLOYED_ELASTICSEARCH = False
    # Simulate already ready → skip the run section
    monkeypatch.setattr(
        patch_elastic_module, "is_bootstrap_ready", lambda: True, raising=False
    )
    monkeypatch.setattr(
        patch_elastic_module, "AsyncFileLock", _NoopAsyncLock, raising=False
    )
    mock_ecm.apply_connection = AsyncMock(return_value=None)

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 200
    # No bootstrap when already ready
    assert mock_bootstrap.run.await_count == 0

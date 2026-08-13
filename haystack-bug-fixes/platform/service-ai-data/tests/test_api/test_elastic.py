# tests/test_api/test_elastic.py
"""Unit tests for the product-setup (Elastic) API endpoints."""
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

    # Default bootstrap status fields for /status; tests can override
    monkeypatch.setattr(
        elastic_mod,
        "get_bootstrap_status",
        AsyncMock(return_value="complete"),
        raising=False,
    )
    monkeypatch.setattr(
        elastic_mod, "get_bootstrap_error", AsyncMock(return_value=None), raising=False
    )
    monkeypatch.setattr(
        elastic_mod,
        "mark_bootstrap_not_ready",
        AsyncMock(return_value=None),
        raising=False,
    )
    monkeypatch.setattr(
        elastic_mod,
        "_is_bootstrap_actively_running",
        AsyncMock(return_value=False),
        raising=False,
    )
    monkeypatch.setattr(
        elastic_mod, "RedisBootstrapLock", _NoopAsyncLock, raising=False
    )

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
    ecm.load_record_from_akv_cached = AsyncMock()
    ecm.save_record_to_akv = MagicMock()
    ecm.save_record_to_akv_async = AsyncMock()
    # Used by /status
    ecm.get_secret_text = MagicMock(return_value=None)
    ecm.get_secret_text_cached = AsyncMock(return_value=None)

    monkeypatch.setattr(elastic_mod, "ecm", ecm)
    return ecm


@pytest.fixture
def mock_bootstrap(monkeypatch, patch_elastic_module):
    """Mock the BootstrapController used by the router."""
    elastic_mod = patch_elastic_module
    bootstrap = MagicMock()
    bootstrap.trigger = AsyncMock(return_value=True)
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


# ---------- helpers ----------


class _NoopAsyncLock:
    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return None

    async def __aexit__(self, exc_type, exc, tb):
        return False


class _RaiseBootstrapLock:
    """Async lock stub that raises lock-not-acquired on enter."""

    def __init__(self, *args, **kwargs):
        """Initialize lock stub."""

    async def __aenter__(self):
        """Raise to simulate a distributed lock contention."""
        import app.api.v1.endpoints.elastic as elastic_mod

        raise elastic_mod.BootstrapLockNotAcquired("busy")

    async def __aexit__(self, exc_type, exc, tb):
        """Exit lock context."""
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
    """Returns readiness and non-secret hosts when configured.

    With es-url missing (None),
    endpoint returns on_prem=True (default).
    """
    mock_ecm.is_ready.return_value = True
    mock_ecm.config = SimpleNamespace(hosts=["http://localhost:9200"])

    # Default get_secret_text returns None for all keys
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
    """Returns not-ready and empty hosts when not configured.

    With es-url missing (None), endpoint returns on_prem=True (default).
    """
    mock_ecm.is_ready.return_value = False
    mock_ecm.config = None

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


def test_status_on_prem_secret_switches_flag(test_client, mock_ecm):
    """es-url with .local domain => on_prem=False."""

    def _get_secret_text(name, *_, **__):
        if name == "es-url":
            return "https://elasticsearch.local:9200"  # URL ending with .local
        return None

    mock_ecm.get_secret_text_cached.side_effect = _get_secret_text
    mock_ecm.is_ready.return_value = False
    mock_ecm.config = None

    resp = test_client.get("/api/v1/product-setup/status")
    assert resp.status_code == 200
    assert resp.json()["on_prem"] is False


def test_status_includes_egress_ip_value_and_on_prem_true(test_client, mock_ecm):
    """If AKV has egress-ip and es-url without .local, on_prem=True."""

    def _get_secret_text(name, *_, **__):
        if name == "platform-aks-egress-ip":
            return "52.160.10.10"
        if name == "es-url":
            return "https://elasticsearch.azure.com:9200"  # Cloud URL, not .local
        return None

    mock_ecm.get_secret_text_cached.side_effect = _get_secret_text
    mock_ecm.is_ready.return_value = True
    mock_ecm.config = SimpleNamespace(hosts=["http://localhost:9200"])

    resp = test_client.get("/api/v1/product-setup/status")
    assert resp.status_code == 200
    body = resp.json()
    assert body["egress_ip"] == "52.160.10.10"
    assert body["on_prem"] is True
    assert body["bootstrap_status"] == "complete"


def test_status_akv_failure_returns_null(test_client, mock_ecm, caplog):
    """If AKV call fails, we return egress_ip=None and log a warning."""

    def _boom(*a, **k):
        raise RuntimeError("akv boom")

    mock_ecm.get_secret_text_cached.side_effect = _boom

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
    mock_ecm.load_record_from_akv_cached.return_value = (rec, "v42")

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
    mock_ecm.load_record_from_akv_cached.side_effect = RuntimeError("akv bad")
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
    mock_ecm.load_record_from_akv_cached.return_value = None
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
    # Success path
    mock_ecm.apply_connection = AsyncMock(return_value=None)
    mock_bootstrap.trigger = AsyncMock(return_value=True)

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 200
    mock_ecm.apply_connection.assert_awaited()
    mock_ecm.save_record_to_akv_async.assert_awaited()
    mock_bootstrap.trigger.assert_awaited()


def test_config_apply_disallowed_mode_returns_400(test_client, patch_elastic_module):
    """Returns 400 when USE_DEPLOYED_ELASTICSEARCH is true."""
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
    mock_ecm.apply_connection = AsyncMock(side_effect=RuntimeError("bad config"))

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 400


def test_config_apply_persist_failure_returns_500(
    test_client, mock_ecm, mock_bootstrap, patch_elastic_module
):
    """AKV persist failure should return 500 and skip bootstrap trigger."""
    mock_ecm.apply_connection = AsyncMock(return_value=None)
    mock_ecm.save_record_to_akv_async = AsyncMock(side_effect=RuntimeError("akv bad"))
    mock_bootstrap.trigger = AsyncMock(return_value=True)

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 500
    assert resp.json()["detail"] == "Failed to persist Elasticsearch configuration"
    mock_bootstrap.trigger.assert_not_awaited()


def test_config_apply_bootstrap_failure_returns_500(
    test_client, mock_ecm, mock_bootstrap, patch_elastic_module, monkeypatch
):
    """If bootstrap.trigger raises, return 500."""
    mock_ecm.apply_connection = AsyncMock(return_value=None)
    mock_bootstrap.trigger = AsyncMock(side_effect=RuntimeError("bootstrap failed"))

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 500
    assert resp.json()["detail"] == "Bootstrap trigger failed after applying config"


def test_config_apply_success_when_bootstrap_already_running(
    test_client, mock_ecm, mock_bootstrap, patch_elastic_module, monkeypatch
):
    """When bootstrap is active, config apply is rejected."""
    mock_ecm.apply_connection = AsyncMock(return_value=None)
    patch_elastic_module._is_bootstrap_actively_running = AsyncMock(return_value=True)
    mock_bootstrap.trigger = AsyncMock(return_value=False)

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 409
    assert "bootstrap is running" in resp.json()["detail"]


def test_config_apply_trigger_returns_false_returns_409(
    test_client, mock_ecm, mock_bootstrap, patch_elastic_module
):
    """If trigger returns False after apply, endpoint should return 409."""
    mock_ecm.apply_connection = AsyncMock(return_value=None)
    patch_elastic_module._is_bootstrap_actively_running = AsyncMock(return_value=False)
    mock_bootstrap.trigger = AsyncMock(return_value=False)

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 409
    assert "bootstrap is running" in resp.json()["detail"]


def test_config_apply_lock_contention_returns_409(
    test_client, mock_ecm, mock_bootstrap, patch_elastic_module, monkeypatch
):
    """Distributed config-apply lock contention should return 409."""
    patch_elastic_module.RedisBootstrapLock = _RaiseBootstrapLock
    mock_ecm.apply_connection = AsyncMock(return_value=None)
    mock_bootstrap.trigger = AsyncMock(return_value=True)
    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 409
    assert "already in progress" in resp.json()["detail"]

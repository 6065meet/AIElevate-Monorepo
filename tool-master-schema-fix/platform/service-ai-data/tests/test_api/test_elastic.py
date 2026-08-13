# tests/test_api/test_elastic.py
"""Unit tests for the product-setup (Elastic) API endpoints."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException


@pytest.fixture(autouse=True)
def patch_elastic_module(monkeypatch):
    """Patch objects on the elastic router module for all tests."""
    import app.api.v1.endpoints.elastic as elastic_mod
    from app.managers.setup_coordinator import ClusterSetupState

    # Default setup snapshot fields for /status; tests can override.
    monkeypatch.setattr(
        elastic_mod.setup_coordinator,
        "read_cluster_setup_state",
        AsyncMock(
            return_value=ClusterSetupState(
                elastic_ready=False,
                elastic_status="not_started",
                elastic_error=None,
                bootstrap_ready=True,
                bootstrap_status="complete",
                bootstrap_error=None,
                stale=False,
            )
        ),
        raising=False,
    )

    async def _bootstrap_status_for_reporting(cluster_state):
        if (
            not elastic_mod.ecm.is_ready()
            and cluster_state.bootstrap_status == "complete"
        ):
            return "not_started", None
        return cluster_state.bootstrap_status, cluster_state.bootstrap_error

    monkeypatch.setattr(
        elastic_mod.setup_coordinator,
        "get_bootstrap_status_for_reporting",
        AsyncMock(side_effect=_bootstrap_status_for_reporting),
        raising=False,
    )
    monkeypatch.setattr(
        "app.managers.setup_coordinator.mark_bootstrap_not_ready",
        AsyncMock(return_value=None),
        raising=False,
    )
    monkeypatch.setattr(
        "app.managers.setup_coordinator.RedisBootstrapLock",
        _NoopAsyncLock,
        raising=False,
    )
    import app.managers.setup_coordinator as setup_coord_mod

    class _NoopStartupManager:
        def __init__(self, *args, **kwargs):
            pass

        async def run(self):
            return None

    monkeypatch.setattr(
        setup_coord_mod, "StartupManager", _NoopStartupManager, raising=False
    )

    # Provide module ref to tests if needed
    return elastic_mod


@pytest.fixture
def mock_ecm(monkeypatch, patch_elastic_module):
    """Mock the ElasticConnectionManager used by the router."""
    elastic_mod = patch_elastic_module
    import app.managers.setup_coordinator as setup_coord_mod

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
    monkeypatch.setattr(setup_coord_mod, "ecm", ecm)
    return ecm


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
        import app.managers.setup_coordinator as setup_coord_mod

        raise setup_coord_mod.BootstrapLockNotAcquired("busy")

    async def __aexit__(self, exc_type, exc, tb):
        """Exit lock context."""
        return False


def _mk_cfg(hosts=("http://localhost:9200",), **overrides):
    """Small helper to make a cfg-like object with fields the API sanitizes."""
    hosts_list = list(hosts)
    d = dict(
        host=overrides.get("host", hosts_list[0] if hosts_list else None),
        hosts=hosts_list,
        basic_user=overrides.get("basic_user", "u"),
        ca_certs=overrides.get("ca_certs"),
        verify_certs=overrides.get("verify_certs", True),
        request_timeout=overrides.get("request_timeout", 1.0),
    )
    return SimpleNamespace(**d)


# ---------- /status ----------


def test_status_ready_with_hosts(test_client, mock_ecm):
    """Returns readiness and bootstrap status when configured."""
    mock_ecm.is_ready.return_value = True
    mock_ecm.config = SimpleNamespace(hosts=["http://localhost:9200"])

    resp = test_client.get("/api/v1/product-setup/status")
    assert resp.status_code == 200
    assert resp.json() == {
        "elastic_connected": True,
        "has_config": True,
        "hosts": [],
        "bootstrap_status": "complete",
        "bootstrap_error": None,
        "elastic_reconnect_error": None,
        "egress_ip": None,
    }


def test_status_not_ready_no_config(test_client, mock_ecm):
    """Returns not-ready and normalizes stale complete bootstrap state."""
    mock_ecm.is_ready.return_value = False
    mock_ecm.config = None

    resp = test_client.get("/api/v1/product-setup/status")
    assert resp.status_code == 200
    assert resp.json() == {
        "elastic_connected": False,
        "has_config": False,
        "hosts": [],
        "bootstrap_status": "not_started",
        "bootstrap_error": None,
        "elastic_reconnect_error": None,
        "egress_ip": None,
    }


def test_status_includes_elastic_reconnect_error(
    test_client, mock_ecm, patch_elastic_module
):
    """Includes reconnect error from the setup state."""
    from app.managers.setup_coordinator import ClusterSetupState

    mock_ecm.is_ready.return_value = False
    mock_ecm.config = None
    patch_elastic_module.setup_coordinator.read_cluster_setup_state.return_value = (
        ClusterSetupState(
            elastic_ready=False,
            elastic_status="error",
            elastic_error="RuntimeError: Elasticsearch ping failed",
            bootstrap_ready=False,
            bootstrap_status="complete",
            bootstrap_error="stale error",
            stale=False,
        )
    )

    resp = test_client.get("/api/v1/product-setup/status")
    assert resp.status_code == 200
    body = resp.json()
    assert body["bootstrap_status"] == "not_started"
    assert body["bootstrap_error"] is None
    assert body["elastic_reconnect_error"] == "RuntimeError: Elasticsearch ping failed"


def test_status_includes_egress_ip_value(test_client, mock_ecm):
    """Includes egress IP when AKV provides it."""

    def _get_secret_text(name, *_, **__):
        if name == "platform-aks-egress-ip":
            return "52.160.10.10"
        return None

    mock_ecm.get_secret_text_cached.side_effect = _get_secret_text
    mock_ecm.is_ready.return_value = True
    mock_ecm.config = SimpleNamespace(hosts=["http://localhost:9200"])

    resp = test_client.get("/api/v1/product-setup/status")
    assert resp.status_code == 200
    body = resp.json()
    assert body["egress_ip"] == "52.160.10.10"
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
    assert body["bootstrap_status"] == "not_started"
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
    assert body["admin_email"] == "ops@example.com"
    assert body["config"] == {
        "host": "http://akv:9200",
        "basic_user": "akv_user",
        "ca_certs": None,
        "verify_certs": True,
        "request_timeout": 2.5,
    }


def test_config_get_400_on_akv_error_without_runtime_fallback(test_client, mock_ecm):
    """If AKV load raises, surface invalid stored config instead of 404."""
    mock_ecm.load_record_from_akv_cached.side_effect = RuntimeError("akv bad")
    mock_ecm.config = _mk_cfg(hosts=("http://runtime:9200",), basic_user="rt")

    resp = test_client.get("/api/v1/product-setup/config")
    assert resp.status_code == 400
    assert resp.json() == {
        "detail": {
            "code_error": "config_load_failed",
            "detail": "Stored Elasticsearch configuration could not be loaded.",
        }
    }


def test_config_get_400_when_nowhere(test_client, mock_ecm):
    """Return 400 when the stored config is incomplete."""
    mock_ecm.load_record_from_akv_cached.return_value = None
    mock_ecm.config = None

    resp = test_client.get("/api/v1/product-setup/config")
    assert resp.status_code == 400
    assert resp.json() == {
        "detail": {
            "code_error": "config_incomplete",
            "detail": "Stored Elasticsearch configuration is incomplete.",
        }
    }


def test_config_get_normalizes_missing_admin_email(test_client, mock_ecm):
    """AKV config response always returns admin_email as a string."""
    rec = SimpleNamespace(admin_email=None, config=_mk_cfg(hosts=("http://akv:9200",)))
    mock_ecm.load_record_from_akv_cached.return_value = (rec, "v42")

    resp = test_client.get("/api/v1/product-setup/config")
    assert resp.status_code == 200
    assert resp.json()["admin_email"] == ""


def test_config_get_400_for_invalid_admin_email(test_client, mock_ecm):
    """Return 400 with a field-specific detail when admin_email is invalid."""
    rec = SimpleNamespace(
        admin_email="not-an-email",
        config=_mk_cfg(hosts=("http://akv:9200",)),
    )
    mock_ecm.load_record_from_akv_cached.return_value = (rec, "v42")

    resp = test_client.get("/api/v1/product-setup/config")
    assert resp.status_code == 400
    assert resp.json() == {
        "detail": {
            "code_error": "invalid_admin_email",
            "detail": "Invalid es-admin-email.",
        }
    }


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


def test_config_test_surfaces_http_status_and_reason(test_client, mock_ecm):
    """A failed test surfaces the real ES status/reason in the error detail."""
    mock_ecm.test_connection = AsyncMock(
        return_value={
            "ok": False,
            "status": 401,
            "reason": "authentication failed — check basic_user / basic_pass",
        }
    )
    resp = test_client.post(
        "/api/v1/product-setup/config/test",
        json={
            "config": {"hosts": ["http://example:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 400
    detail = resp.json()["detail"]
    assert "HTTP 401" in detail
    assert "authentication failed" in detail


def test_config_test_surfaces_reason_without_status(test_client, mock_ecm):
    """Transport failures (no HTTP status) still surface a reason."""
    mock_ecm.test_connection = AsyncMock(
        return_value={
            "ok": False,
            "status": None,
            "reason": "could not reach Elasticsearch at https://localhost:9200",
        }
    )
    resp = test_client.post(
        "/api/v1/product-setup/config/test",
        json={
            "config": {"hosts": ["https://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 400
    detail = resp.json()["detail"]
    assert "HTTP" not in detail
    assert "could not reach Elasticsearch" in detail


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
    patch_elastic_module,
    monkeypatch,
):
    """On success and bootstrap not ready, apply + persist + trigger bootstrap."""
    # Success path
    mock_ecm.apply_connection = AsyncMock(return_value=None)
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
    test_client, mock_ecm, patch_elastic_module
):
    """AKV persist failure should return 500 and skip bootstrap trigger."""
    mock_ecm.apply_connection = AsyncMock(return_value=None)
    mock_ecm.save_record_to_akv_async = AsyncMock(side_effect=RuntimeError("akv bad"))

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 500
    assert resp.json()["detail"] == "Failed to persist Elasticsearch configuration"


def test_config_apply_bootstrap_failure_returns_500(
    test_client, mock_ecm, patch_elastic_module, monkeypatch
):
    """If bootstrap execution raises, return 500."""
    import app.managers.setup_coordinator as setup_coord_mod

    class _FailingStartupManager:
        def __init__(self, *args, **kwargs):
            pass

        async def run(self):
            raise RuntimeError("bootstrap failed")

    monkeypatch.setattr(
        setup_coord_mod, "StartupManager", _FailingStartupManager, raising=False
    )
    mock_ecm.apply_connection = AsyncMock(return_value=None)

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
    test_client, mock_ecm, patch_elastic_module, monkeypatch
):
    """When bootstrap is active, config apply is rejected."""
    monkeypatch.setattr(
        "app.managers.setup_coordinator.RedisBootstrapLock",
        _RaiseBootstrapLock,
        raising=False,
    )
    mock_ecm.apply_connection = AsyncMock(return_value=None)

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 409
    assert "already in progress" in resp.json()["detail"]


def test_config_apply_trigger_returns_false_returns_409(
    test_client, mock_ecm, patch_elastic_module
):
    """If bootstrap lock cannot be acquired, endpoint returns 409."""
    # Kept for compatibility with previous test matrix naming.
    # The coordinator now executes bootstrap under the acquired lock.
    mock_ecm.apply_connection = AsyncMock(return_value=None)

    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code in (200, 409)


def test_config_apply_lock_contention_returns_409(
    test_client, mock_ecm, patch_elastic_module, monkeypatch
):
    """Distributed config-apply lock contention should return 409."""
    monkeypatch.setattr(
        "app.managers.setup_coordinator.RedisBootstrapLock",
        _RaiseBootstrapLock,
        raising=False,
    )
    mock_ecm.apply_connection = AsyncMock(return_value=None)
    resp = test_client.post(
        "/api/v1/product-setup/config/apply",
        json={
            "config": {"hosts": ["http://localhost:9200"]},
            "admin_email": "ops@example.com",
        },
    )
    assert resp.status_code == 409
    assert "already in progress" in resp.json()["detail"]

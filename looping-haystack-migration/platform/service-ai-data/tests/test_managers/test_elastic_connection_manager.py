"""Unit tests for ElasticConnectionManager."""

import asyncio
import os
import pathlib
from typing import Any
from unittest.mock import MagicMock

import pytest

from app.managers.elastic_connection_manager import (
    ElasticConnectionManager,
    ElasticSecretNames,
)

# ---------- Dummy Elasticsearch client ----------


class DummyES:
    """Tiny async ES client double with configurable behavior."""

    instances = []

    def __init__(self, **kwargs):
        """Initialize DummyES and record kwargs."""
        self.kwargs = kwargs
        self._ping_result: Any = True
        self._info_result: Any = {"cluster_name": "dummy"}
        self.closed = False
        DummyES.instances.append(self)

    async def ping(self):
        """Return configured ping result or raise."""
        if isinstance(self._ping_result, Exception):
            raise self._ping_result
        return self._ping_result

    async def info(self):
        """Return configured info result or raise."""
        if isinstance(self._info_result, Exception):
            raise self._info_result
        return self._info_result

    async def close(self):
        """Mark as closed."""
        self.closed = True


@pytest.fixture(autouse=True)
def _reset_dummy_es_instances():
    """Reset DummyES.instances before and after each test."""
    DummyES.instances = []
    yield
    DummyES.instances = []


@pytest.fixture
def manager(monkeypatch):
    """Return ElasticConnectionManager with DummyES and status stubs patched in."""
    # Use DummyES for all ES clients
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.AsyncElasticsearch", DummyES
    )

    # Stub out elastic status side-effects by default; individual tests can override.
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_not_started_if_unset",
        lambda: None,
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_in_progress",
        lambda: None,
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_error",
        lambda *_a, **_k: None,
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.mark_elastic_ready",
        lambda: None,
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_complete",
        lambda: None,
    )

    return ElasticConnectionManager()


def make_cfg(kwargs: dict[str, Any]) -> MagicMock:
    """Make a MagicMock ElasticConfig with client_kwargs returning given dict."""
    cfg = MagicMock()
    cfg.client_kwargs.return_value = kwargs
    return cfg


# ---------- New status/init tests ----------


def test_init_sets_elastic_status_not_started_if_unset(monkeypatch):
    """__init__ should call set_elastic_status_not_started_if_unset exactly once."""
    called = {"count": 0}

    def _mark():
        called["count"] += 1

    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_not_started_if_unset",
        _mark,
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.AsyncElasticsearch", DummyES
    )

    ElasticConnectionManager()
    assert called["count"] == 1


# ---------- Lifecycle tests ----------


def test_is_ready_and_client_property_when_unset(manager: ElasticConnectionManager):
    """Test is_ready and client property when unset."""
    assert manager.is_ready() is False
    with pytest.raises(RuntimeError, match="not configured"):
        _ = manager.client


@pytest.mark.asyncio
async def test_wait_ready_unblocks_after_apply(manager: ElasticConnectionManager):
    """Test wait_ready unblocks after apply_connection."""
    cfg = make_cfg({"hosts": ["http://localhost:9200"]})
    waiter_done = False

    async def waiter():
        nonlocal waiter_done
        await manager.wait_ready()
        waiter_done = True

    task = asyncio.create_task(waiter())
    await asyncio.sleep(0)

    await manager.apply_connection(cfg)
    await task

    assert waiter_done
    assert manager.is_ready()
    assert isinstance(manager.client, DummyES)


@pytest.mark.asyncio
async def test_test_connection_success_with_info(manager: ElasticConnectionManager):
    """Test test_connection returns info on success."""
    cfg = make_cfg({"a": 1})
    out = await manager.test_connection(cfg)
    assert out["ok"] is True
    assert out["info"] == {"cluster_name": "dummy"}
    assert DummyES.instances[0].closed is True


@pytest.mark.asyncio
async def test_test_connection_ping_false_returns_no_info(
    monkeypatch, manager: ElasticConnectionManager
):
    """Test test_connection returns None info when ping is False."""

    def factory(**kwargs):
        inst = DummyES(**kwargs)
        inst._ping_result = False
        return inst

    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.AsyncElasticsearch", factory
    )
    out = await manager.test_connection(make_cfg({"x": "y"}))
    assert out["ok"] is False
    assert out["info"] is None
    assert DummyES.instances[0].closed is True


@pytest.mark.asyncio
async def test_apply_connection_success_sets_client_and_closes_old(
    manager: ElasticConnectionManager,
):
    """Test apply_connection sets client and closes old one."""
    cfg1 = make_cfg({"hosts": ["http://es1"]})
    cfg2 = make_cfg({"hosts": ["http://es2"]})

    await manager.apply_connection(cfg1)
    first = manager.client
    await manager.apply_connection(cfg2)
    second = manager.client

    assert first is not second
    assert first.closed is True
    assert second.closed is False
    assert manager.config is cfg2


@pytest.mark.asyncio
async def test_apply_connection_success_sets_cluster_status(monkeypatch, manager):
    """apply_connection success should set in_progress -> ready + complete, no error."""
    calls = {"in_progress": 0, "ready": 0, "complete": 0, "error": []}

    def _in_progress():
        calls["in_progress"] += 1

    def _ready():
        calls["ready"] += 1

    def _complete():
        calls["complete"] += 1

    def _error(msg):
        calls["error"].append(msg)

    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_in_progress",
        _in_progress,
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.mark_elastic_ready",
        _ready,
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_complete",
        _complete,
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_error",
        _error,
    )

    cfg = make_cfg({"hosts": ["http://es-success"]})
    await manager.apply_connection(cfg)

    assert calls["in_progress"] == 1
    assert calls["ready"] == 1
    assert calls["complete"] == 1
    assert calls["error"] == []


@pytest.mark.asyncio
async def test_apply_connection_ping_false_raises_and_closes_new(
    monkeypatch, manager: ElasticConnectionManager
):
    """Test apply_connection raises when ping is False and sets error status."""
    calls = {"in_progress": 0, "ready": 0, "complete": 0, "error": []}

    def _in_progress():
        calls["in_progress"] += 1

    def _ready():
        calls["ready"] += 1

    def _complete():
        calls["complete"] += 1

    def _error(msg):
        calls["error"].append(msg)

    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_in_progress",
        _in_progress,
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.mark_elastic_ready",
        _ready,
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_complete",
        _complete,
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_error",
        _error,
    )

    def factory(**kwargs):
        inst = DummyES(**kwargs)
        inst._ping_result = False
        return inst

    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.AsyncElasticsearch", factory
    )

    with pytest.raises(RuntimeError):
        await manager.apply_connection(make_cfg({"hosts": ["bad"]}))

    assert DummyES.instances[0].closed is True
    assert manager.is_ready() is False

    assert calls["in_progress"] == 1
    # Should have recorded exactly one error, and not mark ready/complete
    assert len(calls["error"]) == 1
    assert calls["ready"] == 0
    assert calls["complete"] == 0


# ---------- Cert and kwargs tests ----------


def test_materialize_ca_certs_returns_existing_path(
    manager: ElasticConnectionManager,
):
    """Test _materialize_ca_certs returns existing path when under approved dir."""
    f = manager._cert_dir / "ca.pem"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text("CERT")
    out = manager._materialize_ca_certs(str(f))
    assert out == str(f.resolve())


def test_materialize_ca_certs_rejects_file_uri(manager: ElasticConnectionManager):
    """Test _materialize_ca_certs rejects file:// URIs."""
    out = manager._materialize_ca_certs("file:///etc/ssl/cert.pem")
    assert out is None


def test_materialize_ca_certs_ignores_large_non_pem(manager: ElasticConnectionManager):
    """Test _materialize_ca_certs ignores huge non-PEM strings."""
    big = "X" * (1_000_000 + 10)
    out = manager._materialize_ca_certs(big)
    assert out is None


def test_materialize_ca_certs_existing_path_too_large_returns_none(
    manager: ElasticConnectionManager,
):
    """Test _materialize_ca_certs ignores too-large files (even under approved dir)."""
    f = manager._cert_dir / "big.pem"
    f.parent.mkdir(parents=True, exist_ok=True)
    # Create file a little larger than 1MB
    f.write_bytes(b"X" * (1_000_000 + 5))
    out = manager._materialize_ca_certs(str(f))
    assert out is None


def test_materialize_ca_certs_rejects_outside_approved_dir(
    manager: ElasticConnectionManager, tmp_path
):
    """Absolute path outside approved dir should be rejected."""
    f = tmp_path / "outside.pem"
    f.write_text("CERT")
    out = manager._materialize_ca_certs(str(f.resolve()))
    assert out is None


def test_materialize_ca_certs_expanduser_path(
    manager: ElasticConnectionManager, monkeypatch
):
    """Test '~' resolves and is accepted ONLY when HOME is the approved dir."""
    import os

    # Point HOME/USERPROFILE to the approved directory and create ~/ca.pem inside it
    # Windows uses USERPROFILE, Unix uses HOME
    if os.name == "nt":
        monkeypatch.setenv("USERPROFILE", str(manager._cert_dir))
    else:
        monkeypatch.setenv("HOME", str(manager._cert_dir))
    home_file = manager._cert_dir / "ca.pem"
    home_file.write_text("CERT")
    out = manager._materialize_ca_certs("~/ca.pem")
    assert out == str(home_file.resolve())


def test_materialize_ca_certs_writes_pem_and_caches_unescaped(
    monkeypatch, manager: ElasticConnectionManager
):
    """Test PEM with escaped newlines is unescaped, written, and cached."""
    pem_escaped = "-----BEGIN CERTIFICATE-----\\nABC\\n-----END CERTIFICATE-----"
    monkeypatch.setattr(os, "chmod", lambda *_: None)
    path1 = manager._materialize_ca_certs(pem_escaped)
    path2 = manager._materialize_ca_certs(pem_escaped)
    assert path1 == path2
    p = pathlib.Path(path1)
    assert p.exists()
    # Ensure real newlines were written
    assert (
        "-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----" in p.read_text()
    )


def test_client_kwargs_with_materialized_certs(
    monkeypatch, manager: ElasticConnectionManager
):
    """Test _client_kwargs_with_materialized_certs injects materialized path."""
    fake_path = "/tmp/fake.pem"
    monkeypatch.setattr(manager, "_materialize_ca_certs", lambda _: fake_path)
    cfg = make_cfg({"ca_certs": "abc", "hosts": ["http://h"]})
    kw = manager._client_kwargs_with_materialized_certs(cfg)
    assert kw["ca_certs"] == fake_path


def test_client_kwargs_with_materialized_certs_removes_invalid(
    monkeypatch, manager: ElasticConnectionManager
):
    """Test _client_kwargs_with_materialized_certs removes ca_certs when invalid."""
    monkeypatch.setattr(manager, "_materialize_ca_certs", lambda _: None)
    cfg = make_cfg({"ca_certs": "not-a-pem-and-not-a-file", "hosts": ["http://h"]})
    kw = manager._client_kwargs_with_materialized_certs(cfg)
    assert "ca_certs" not in kw


def test_materialize_ca_certs_non_pem_and_not_file_returns_none(
    manager: ElasticConnectionManager,
):
    """Test _materialize_ca_certs returns None for junk inputs."""
    out = manager._materialize_ca_certs("this-is-not-a-file-or-pem")
    assert out is None


# ---------- AKV behavior tests ----------


class FakeSecret:
    """Simple LoadedSecret stand-in."""

    def __init__(self, value, version="v1"):
        """Initialize with value and version."""
        self.value = value
        self.version = version


class FakeAKV:
    """Simple in-memory AKV stub."""

    def __init__(
        self,
        *,
        raise_on_set: bool = False,
        raise_on_get: bool = False,
        raise_on_exists: bool = False,
    ):
        """Initialize empty store with optional failure modes."""
        self.store: dict[str, FakeSecret] = {}
        self.raise_on_set = raise_on_set
        self.raise_on_get = raise_on_get
        self.raise_on_exists = raise_on_exists

    def get_secret(self, name, use_cache=True):
        """Return stored FakeSecret or None (or raise if configured)."""
        if self.raise_on_get:
            raise RuntimeError("boom-get")
        return self.store.get(name)

    def set_secret(self, name, value):
        """Store value and return version (or raise if configured)."""
        if self.raise_on_set:
            raise RuntimeError("boom-set")
        ver = f"v{len(self.store) + 1}"
        self.store[name] = FakeSecret(value, ver)
        return ver

    def exists(self, name):
        """Return True if secret exists (or raise if configured)."""
        if self.raise_on_exists:
            raise RuntimeError("boom-exists")
        return name in self.store


def test_get_secret_text_handles_exception(monkeypatch):
    """get_secret_text returns None when AKV get_secret raises."""
    fake = FakeAKV(raise_on_get=True)
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_not_started_if_unset",
        lambda: None,
    )
    mgr = ElasticConnectionManager(akv=fake)
    assert mgr.get_secret_text("anything") is None


def test_record_exists_in_akv_handles_exception(monkeypatch):
    """record_exists_in_akv returns False when AKV exists raises."""
    fake = FakeAKV(raise_on_exists=True)
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_not_started_if_unset",
        lambda: None,
    )
    mgr = ElasticConnectionManager(akv=fake)
    assert mgr.record_exists_in_akv() is False


def test_load_record_from_akv_none_if_no_url(monkeypatch):
    """load_record_from_akv returns None when es-url missing."""
    fake = FakeAKV()
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_not_started_if_unset",
        lambda: None,
    )
    mgr = ElasticConnectionManager(akv=fake)
    rec = mgr.load_record_from_akv()
    assert rec is None


def test_load_record_from_akv_builds_config_with_default_admin(monkeypatch):
    """load_record_from_akv builds config and uses default admin when missing."""
    fake = FakeAKV()
    names = ElasticSecretNames()
    fake.store = {
        names.url: FakeSecret("https://es:9200", "v1"),
        # user/password/ca/admin may be missing
    }
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_not_started_if_unset",
        lambda: None,
    )
    mgr = ElasticConnectionManager(akv=fake, secret_names=names)
    rec_version = mgr.load_record_from_akv()
    assert rec_version is not None
    rec, version = rec_version
    assert rec.config.host == "https://es:9200"
    assert str(rec.admin_email) == "sa@ailevate.com"
    # versions string should still include all keys (some empty)
    assert "es-url:v1" in version
    assert "es-user:" in version
    assert "es-password:" in version
    assert "es-http-ca:" in version
    assert "es-admin-email:" in version


def test_load_record_from_akv_builds_config(monkeypatch):
    """load_record_from_akv builds ElasticConfigRecord correctly."""
    fake = FakeAKV()
    names = ElasticSecretNames()
    fake.store = {
        names.url: FakeSecret("https://es:9200", "v1"),
        names.user: FakeSecret("user", "v2"),
        names.password: FakeSecret("pass", "v3"),
        names.http_ca: FakeSecret("PEM", "v4"),
        names.admin_email: FakeSecret("a@b.c", "v5"),
    }
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_not_started_if_unset",
        lambda: None,
    )
    mgr = ElasticConnectionManager(akv=fake, secret_names=names)
    rec, version = mgr.load_record_from_akv()
    assert rec.config.host == "https://es:9200"
    assert rec.config.basic_user == "user"
    assert rec.config.basic_pass == "pass"
    assert rec.admin_email == "a@b.c"
    assert "es-url" in version and "v1" in version


def test_save_record_to_akv_writes_all(monkeypatch):
    """save_record_to_akv writes all five secrets."""
    fake = FakeAKV()
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_not_started_if_unset",
        lambda: None,
    )
    mgr = ElasticConnectionManager(akv=fake)
    cfg = MagicMock()
    cfg.host = "http://es"
    cfg.hosts = ["http://es"]
    cfg.basic_user = "u"
    cfg.basic_pass = "p"
    cfg.ca_certs = "pem"
    rec = MagicMock()
    rec.config = cfg
    rec.admin_email = "admin@x.y"

    version = mgr.save_record_to_akv(rec)
    assert all(name in fake.store for name in vars(ElasticSecretNames()).values())
    assert "es-url" in version and "v" in version


def test_save_record_to_akv_propagates_exception(monkeypatch):
    """save_record_to_akv raises when AKV set_secret fails."""
    fake = FakeAKV(raise_on_set=True)
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_not_started_if_unset",
        lambda: None,
    )
    mgr = ElasticConnectionManager(akv=fake)
    cfg = MagicMock()
    cfg.host = "http://es"
    cfg.hosts = ["http://es"]
    cfg.basic_user = ""
    cfg.basic_pass = ""
    cfg.ca_certs = ""
    rec = MagicMock()
    rec.config = cfg
    rec.admin_email = "admin@x.y"
    with pytest.raises(RuntimeError, match="boom-set"):
        mgr.save_record_to_akv(rec)


def test_record_exists_in_akv_true_and_false(monkeypatch):
    """record_exists_in_akv returns True only if es-url exists."""
    fake = FakeAKV()
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_not_started_if_unset",
        lambda: None,
    )
    mgr = ElasticConnectionManager(akv=fake)
    assert mgr.record_exists_in_akv() is False
    fake.set_secret("es-url", "u")
    assert mgr.record_exists_in_akv() is True

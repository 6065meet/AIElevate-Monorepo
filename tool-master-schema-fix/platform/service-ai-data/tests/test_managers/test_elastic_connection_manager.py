"""Unit tests for ElasticConnectionManager."""

import asyncio
import os
import pathlib
from types import SimpleNamespace
from typing import Any, cast
from unittest.mock import AsyncMock, MagicMock

import pytest
from elastic_transport import ConnectionError as ESConnectionError
from elasticsearch import ApiError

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
        "app.managers.elastic_connection_manager.set_elastic_status_in_progress",
        AsyncMock(return_value=None),
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_error",
        AsyncMock(return_value=None),
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.mark_elastic_ready",
        AsyncMock(return_value=None),
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.set_elastic_status_complete",
        AsyncMock(return_value=None),
    )

    return ElasticConnectionManager()


def make_cfg(kwargs: dict[str, Any]) -> MagicMock:
    """Make a MagicMock ElasticConfig with client_kwargs returning given dict."""
    cfg = MagicMock()
    cfg.client_kwargs.return_value = kwargs
    return cfg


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
async def test_test_connection_auth_failure_surfaces_status(
    monkeypatch, manager: ElasticConnectionManager
):
    """test_connection surfaces HTTP 401 and an auth-specific reason."""

    def factory(**kwargs):
        inst = DummyES(**kwargs)
        inst._info_result = ApiError(
            "unauthorized", meta=SimpleNamespace(status=401), body={}
        )
        return inst

    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.AsyncElasticsearch", factory
    )
    out = await manager.test_connection(make_cfg({"x": "y"}))
    assert out["ok"] is False
    assert out["status"] == 401
    assert "authentication failed" in out["reason"]
    assert DummyES.instances[0].closed is True


@pytest.mark.asyncio
async def test_test_connection_transport_error_has_no_status(
    monkeypatch, manager: ElasticConnectionManager
):
    """test_connection reports a reason with no HTTP status for transport errors."""

    def factory(**kwargs):
        inst = DummyES(**kwargs)
        inst._info_result = ESConnectionError("connection refused")
        return inst

    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.AsyncElasticsearch", factory
    )
    out = await manager.test_connection(make_cfg({"x": "y"}))
    assert out["ok"] is False
    assert out["status"] is None
    assert "could not reach Elasticsearch" in out["reason"]
    assert DummyES.instances[0].closed is True


@pytest.mark.asyncio
async def test_apply_connection_success_sets_client_and_closes_old(
    manager: ElasticConnectionManager,
):
    """Test apply_connection sets client and closes old one."""
    cfg1 = make_cfg({"hosts": ["http://es1"]})
    cfg2 = make_cfg({"hosts": ["http://es2"]})

    await manager.apply_connection(cfg1)
    first = cast(DummyES, manager.client)
    await manager.apply_connection(cfg2)
    second = cast(DummyES, manager.client)

    assert first is not second
    assert first.closed is True
    assert second.closed is False
    assert manager.config is cfg2


@pytest.mark.asyncio
async def test_apply_connection_success_sets_cluster_status(monkeypatch, manager):
    """apply_connection success should set in_progress -> ready + complete, no error."""
    calls = {"in_progress": 0, "ready": 0, "complete": 0, "error": []}

    async def _in_progress():
        calls["in_progress"] += 1

    async def _ready():
        calls["ready"] += 1

    async def _complete():
        calls["complete"] += 1

    async def _error(msg):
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
async def test_apply_connection_probe_failure_raises_and_closes_new(
    monkeypatch, manager: ElasticConnectionManager
):
    """apply_connection raises when the probe fails and records a diagnostic error."""
    calls = {"in_progress": 0, "ready": 0, "complete": 0, "error": []}

    async def _in_progress():
        calls["in_progress"] += 1

    async def _ready():
        calls["ready"] += 1

    async def _complete():
        calls["complete"] += 1

    async def _error(msg):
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
        inst._info_result = ApiError(
            "unauthorized", meta=SimpleNamespace(status=401), body={}
        )
        return inst

    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.AsyncElasticsearch", factory
    )

    with pytest.raises(ApiError):
        await manager.apply_connection(make_cfg({"hosts": ["bad"]}))

    assert DummyES.instances[0].closed is True
    assert manager.is_ready() is False

    assert calls["in_progress"] == 1
    # Should have recorded exactly one error, and not mark ready/complete
    assert len(calls["error"]) == 1
    # The recorded error should carry the real HTTP status, not a generic message.
    assert "HTTP 401" in calls["error"][0]
    assert calls["ready"] == 0
    assert calls["complete"] == 0


@pytest.mark.asyncio
async def test_close_cleans_resources_and_pem_cache(
    manager: ElasticConnectionManager,
):
    """close() should clean client, AKV resources, and cached cert files."""
    # Seed a client/config/ready state so close() has work to do.
    await manager.apply_connection(make_cfg({"hosts": ["http://es-close-test"]}))
    assert manager.is_ready() is True

    # Seed temporary PEM files tracked by the cache.
    pem_one = manager._cert_dir / "test-one.pem"
    pem_two = manager._cert_dir / "test-two.pem"
    pem_one.write_text("CERT-ONE")
    pem_two.write_text("CERT-TWO")
    manager._pem_cache["one"] = str(pem_one)
    manager._pem_cache["two"] = str(pem_two)

    akv_close = AsyncMock(return_value=None)
    manager._akv.aclose = akv_close

    await manager.close()

    assert manager._client is None
    assert manager._config is None
    assert manager.is_ready() is False
    akv_close.assert_awaited_once()
    assert not pem_one.exists()
    assert not pem_two.exists()
    assert manager._pem_cache == {}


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
    assert path1 is not None
    p = pathlib.Path(path1)
    assert p.exists()
    # Ensure real newlines were written
    assert (
        "-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----" in p.read_text()
    )


def test_materialize_ca_certs_race_condition_target_exists_before_write(
    manager: ElasticConnectionManager,
):
    """Concurrent callers that find target already on disk must not error.

    Simulates the race: _pem_cache is empty but a concurrent writer has already
    placed the final .pem file on disk before this caller reaches os.replace.
    The early-exit check (target.is_file()) should return the path without
    attempting any write and without raising.
    """
    pem = "-----BEGIN CERTIFICATE-----\nCONC\n-----END CERTIFICATE-----"
    # First call: writes the file normally and populates _pem_cache.
    path1 = manager._materialize_ca_certs(pem)
    assert path1 is not None

    # Simulate a second instance that lost the _pem_cache (e.g. second process or
    # fresh manager object) but the file is already on disk from the first caller.
    manager2 = ElasticConnectionManager.__new__(ElasticConnectionManager)
    manager2._cert_dir = manager._cert_dir
    manager2._pem_cache = {}  # empty cache — simulates losing the race
    manager2._akv = manager._akv
    manager2._secrets = manager._secrets

    # Should return the existing file without raising or writing.
    path2 = manager2._materialize_ca_certs(pem)
    assert path2 == path1
    assert manager2._pem_cache  # populated by the early-exit path


def test_materialize_ca_certs_race_condition_recovered_from_exception(
    monkeypatch, manager: ElasticConnectionManager
):
    """Exception during os.replace is silently recovered if target exists.

    Simulates the race where os.replace raises ENOENT (the tmp file was already
    renamed by a concurrent caller) but the target .pem exists and is valid.
    The exception handler must return the existing target rather than re-raising.
    """
    pem = "-----BEGIN CERTIFICATE-----\nRACE\n-----END CERTIFICATE-----"

    # First call without any patching: discover the target path and ensure it
    # does not exist on disk (it may persist from a prior run in the shared
    # /tmp directory).  Clearing the pem_cache ensures the second call below
    # cannot short-circuit through the in-process cache either.
    initial = manager._materialize_ca_certs(pem)
    assert initial is not None
    pathlib.Path(initial).unlink(missing_ok=True)
    manager._pem_cache.clear()

    original_replace = os.replace
    replace_call_count = {"n": 0}

    def fake_replace(src: str, dst: str) -> None:
        replace_call_count["n"] += 1
        # Do the real rename so the target now exists on disk …
        original_replace(src, dst)
        # … then raise ENOENT to simulate the tmp file having been consumed by
        # a concurrent caller before our os.replace ran.
        raise FileNotFoundError(2, "No such file or directory", f"{src!r} -> {dst!r}")

    monkeypatch.setattr(os, "replace", fake_replace)
    monkeypatch.setattr(os, "chmod", lambda *_: None)

    # Must not raise despite the simulated ENOENT from os.replace.
    result = manager._materialize_ca_certs(pem)
    assert result is not None
    assert pathlib.Path(result).is_file()
    assert replace_call_count["n"] == 1


def test_materialize_ca_certs_success_path_with_isolated_cert_dir(
    monkeypatch, manager: ElasticConnectionManager, tmp_path
):
    """Normal write-and-cache path (lines 235-236) using an isolated tmp dir.

    So no pre-existing .pem file short-circuits the write.
    """
    import hashlib

    pem = "-----BEGIN CERTIFICATE-----\nSUCCESSPATH\n-----END CERTIFICATE-----"
    monkeypatch.setattr(os, "chmod", lambda *_: None)
    manager._cert_dir = tmp_path
    manager._pem_cache = {}

    result = manager._materialize_ca_certs(pem)

    assert result is not None
    assert pathlib.Path(result).exists()
    digest = hashlib.sha256(pem.encode()).hexdigest()[:16]
    assert manager._pem_cache.get(digest) == result


def test_materialize_ca_certs_ntf_raises_permission_error_tmp_path_none(
    monkeypatch, manager: ElasticConnectionManager, tmp_path
):
    """NamedTemporaryFile raising PermissionError before tmp_path is assigned.

    Covers the ``if tmp_path is not None`` False-branch (230->232) inside
    ``except Exception``.
    """
    import tempfile as _tempfile

    pem = "-----BEGIN CERTIFICATE-----\nNOPERM\n-----END CERTIFICATE-----"
    manager._cert_dir = tmp_path
    manager._pem_cache = {}

    class _FailNTF:
        def __init__(self, **kwargs):
            raise PermissionError("access denied to cert dir")

        def __enter__(self):
            return self  # pragma: no cover

        def __exit__(self, *args):
            pass  # pragma: no cover

    monkeypatch.setattr(_tempfile, "NamedTemporaryFile", _FailNTF)
    monkeypatch.setattr(os, "chmod", lambda *_: None)

    with pytest.raises(PermissionError):
        manager._materialize_ca_certs(pem)


def test_materialize_ca_certs_ntf_raises_file_not_found_with_no_tmp_path(
    monkeypatch, manager: ElasticConnectionManager
):
    """NamedTemporaryFile raising FileNotFoundError before tmp_path is assigned.

    Exercises the ``if tmp_path is not None`` False branch (219->221) and the
    ``if target.is_file()`` False branch (lines 224-225).
    """
    import tempfile as _tempfile

    pem = "-----BEGIN CERTIFICATE-----\nNOTMP\n-----END CERTIFICATE-----"

    class _FailNTF:
        def __init__(self, **kwargs):
            raise FileNotFoundError(
                2, "No such file or directory", kwargs.get("dir", "")
            )  # noqa: E501

        def __enter__(self):
            return self  # pragma: no cover

        def __exit__(self, *args):
            pass  # pragma: no cover

    monkeypatch.setattr(_tempfile, "NamedTemporaryFile", _FailNTF)
    monkeypatch.setattr(os, "chmod", lambda *_: None)

    with pytest.raises(FileNotFoundError):
        manager._materialize_ca_certs(pem)


def test_materialize_ca_certs_generic_exception_on_replace_reraises(
    monkeypatch, manager: ElasticConnectionManager
):
    """A non-FileNotFoundError raised by os.replace triggers the broad handler.

    Exercises ``except Exception`` (lines 226-233) and re-raises.
    """
    pem = "-----BEGIN CERTIFICATE-----\nPERMERR\n-----END CERTIFICATE-----"
    monkeypatch.setattr(os, "chmod", lambda *_: None)
    monkeypatch.setattr(os, "replace", MagicMock(side_effect=PermissionError("denied")))

    with pytest.raises(PermissionError):
        manager._materialize_ca_certs(pem)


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

    def __init__(self, value, version="v1", content_type=None):
        """Initialize with value and version."""
        self.value = value
        self.version = version
        self.content_type = content_type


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

    def get_secret(self, name):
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


class FakeKeyBuilder:
    """Minimal key builder for Redis AKV cache tests."""

    class _Ns:
        def __init__(self, ns_name: str, version: int):
            self.ns_name = ns_name
            self.version = version

        def key(self, name: str) -> str:
            return f"{self.ns_name}:v{self.version}:{name}"

    def ns(self, ns_name: str, version: int = 1):
        """Return namespaced key helper."""
        return self._Ns(ns_name, version)


class FakeCache:
    """Simple cache stub for ECM Redis cache flows."""

    def __init__(self):
        """Initialize internal fake cache state."""
        self.deleted = []
        self.set_calls = []
        self.get_or_set_json_result: Any = None
        self.raise_on_get_or_set = False
        self.raise_on_delete = False
        self.raise_on_set = False

    async def get_or_set_json(self, key, ttl_s, loader):
        """Return configured result or loader output."""
        if self.raise_on_get_or_set:
            raise RuntimeError("cache down")
        if self.get_or_set_json_result is not None:
            return self.get_or_set_json_result
        return await loader()

    async def set_json(self, key, payload, ttl_s):
        """Record negative-cache set operations."""
        if self.raise_on_set:
            raise RuntimeError("set failed")
        self.set_calls.append((key, payload, ttl_s))
        return True

    async def delete(self, *keys):
        """Record delete operations."""
        if self.raise_on_delete:
            raise RuntimeError("delete failed")
        self.deleted.append(keys)
        return len(keys)


def test_get_secret_text_handles_exception():
    """get_secret_text returns None when AKV get_secret raises."""
    fake = FakeAKV(raise_on_get=True)
    mgr = ElasticConnectionManager(akv=fake)
    assert mgr.get_secret_text("anything") is None


def test_record_exists_in_akv_handles_exception():
    """record_exists_in_akv returns False when AKV exists raises."""
    fake = FakeAKV(raise_on_exists=True)
    mgr = ElasticConnectionManager(akv=fake)
    assert mgr.record_exists_in_akv() is False


def test_load_record_from_akv_none_if_no_url():
    """load_record_from_akv returns None when es-url missing."""
    fake = FakeAKV()
    mgr = ElasticConnectionManager(akv=fake)
    rec = mgr.load_record_from_akv()
    assert rec is None


def test_load_record_from_akv_builds_config_without_admin_fallback():
    """load_record_from_akv leaves admin_email unset when the secret is missing."""
    fake = FakeAKV()
    names = ElasticSecretNames()
    fake.store = {
        names.url: FakeSecret("https://es:9200", "v1"),
        # user/password/ca/admin may be missing
    }
    mgr = ElasticConnectionManager(akv=fake, secret_names=names)
    rec_version = mgr.load_record_from_akv()
    assert rec_version is not None
    rec, version = rec_version
    assert rec.config.host == "https://es:9200"
    assert rec.admin_email is None
    # versions string should still include all keys (some empty)
    assert "es-url:v1" in version
    assert "es-user:" in version
    assert "es-password:" in version
    assert "es-http-ca:" in version
    assert "es-admin-email:" in version


def test_load_record_from_akv_builds_config():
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
    mgr = ElasticConnectionManager(akv=fake, secret_names=names)
    rec_version = mgr.load_record_from_akv()
    assert rec_version is not None
    rec, version = rec_version
    assert rec.config.host == "https://es:9200"
    assert rec.config.basic_user == "user"
    assert rec.config.basic_pass == "pass"
    assert rec.admin_email == "a@b.c"
    assert "es-url" in version and "v1" in version


def test_save_record_to_akv_writes_all():
    """save_record_to_akv writes all five secrets."""
    fake = FakeAKV()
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


def test_save_record_to_akv_propagates_exception():
    """save_record_to_akv raises when AKV set_secret fails."""
    fake = FakeAKV(raise_on_set=True)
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


def test_record_exists_in_akv_true_and_false():
    """record_exists_in_akv returns True only if es-url exists."""
    fake = FakeAKV()
    mgr = ElasticConnectionManager(akv=fake)
    assert mgr.record_exists_in_akv() is False
    fake.set_secret("es-url", "u")
    assert mgr.record_exists_in_akv() is True


@pytest.mark.asyncio
async def test_load_secret_payload_and_cache_key(monkeypatch):
    """ECM should build deterministic cache key and normalize missing secrets."""
    fake = FakeAKV()
    mgr = ElasticConnectionManager(akv=fake)
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.get_key_builder",
        lambda: FakeKeyBuilder(),
    )
    assert mgr._akv_cache_key("es-url") == "akv_secret:v1:es-url"

    payload = await mgr._load_secret_payload("es-url", use_cache=True)
    assert payload["found"] is False
    assert payload["value"] is None


@pytest.mark.asyncio
async def test_get_secret_payload_cached_negative_ttl(monkeypatch):
    """Missing payload should set short negative TTL entry in Redis cache."""
    fake = FakeAKV()
    mgr = ElasticConnectionManager(akv=fake)
    cache = FakeCache()
    cache.get_or_set_json_result = {
        "found": False,
        "value": None,
        "version": None,
        "content_type": None,
    }
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.get_key_builder",
        lambda: FakeKeyBuilder(),
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.get_cache", lambda: cache
    )
    payload = await mgr.get_secret_payload_cached("es-url", use_cache=True)
    assert payload["found"] is False
    assert len(cache.set_calls) == 1


@pytest.mark.asyncio
async def test_get_secret_payload_cached_non_dict_fallback(monkeypatch):
    """Non-dict cache payload should normalize to missing payload shape."""
    fake = FakeAKV()
    mgr = ElasticConnectionManager(akv=fake)
    cache = FakeCache()
    cache.get_or_set_json_result = "not-dict"
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.get_key_builder",
        lambda: FakeKeyBuilder(),
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.get_cache", lambda: cache
    )
    payload = await mgr.get_secret_payload_cached("es-url", use_cache=True)
    assert payload == {"found": False, "value": None}


@pytest.mark.asyncio
async def test_get_secret_payload_cached_redis_failure_falls_back(monkeypatch):
    """Cache errors should fall back to direct AKV load path."""
    fake = FakeAKV()
    fake.store["es-url"] = FakeSecret("http://es", "v1")
    mgr = ElasticConnectionManager(akv=fake)
    cache = FakeCache()
    cache.raise_on_get_or_set = True
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.get_key_builder",
        lambda: FakeKeyBuilder(),
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.get_cache", lambda: cache
    )
    payload = await mgr.get_secret_payload_cached("es-url", use_cache=True)
    assert payload["found"] is True
    assert payload["value"] == "http://es"


@pytest.mark.asyncio
async def test_get_secret_text_cached_and_invalidate_paths(monkeypatch):
    """Text getter and invalidation helpers should handle success + failure paths."""
    fake = FakeAKV()
    mgr = ElasticConnectionManager(akv=fake)
    cache = FakeCache()
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.get_key_builder",
        lambda: FakeKeyBuilder(),
    )
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.get_cache", lambda: cache
    )

    cache.get_or_set_json_result = {"found": True, "value": 123, "version": "v1"}
    assert await mgr.get_secret_text_cached("es-url", use_cache=True) is None
    cache.get_or_set_json_result = {
        "found": True,
        "value": "http://es",
        "version": "v1",
    }
    assert await mgr.get_secret_text_cached("es-url", use_cache=True) == "http://es"

    await mgr.invalidate_secret_cache("es-url")
    await mgr.invalidate_secret_caches(["es-url", "es-user"])
    assert cache.deleted

    cache.raise_on_delete = True
    await mgr.invalidate_secret_cache("es-url")
    await mgr.invalidate_secret_caches(["es-url"])


def test_build_config_from_values_skips_verification_without_http_ca():
    """Missing AKV CA data should disable cert verification in built config."""
    fake = FakeAKV()
    mgr = ElasticConnectionManager(akv=fake)
    cfg = mgr._build_config_from_values("http://es", "u", "p", "")
    assert cfg is not None
    assert cfg.verify_certs is False
    assert cfg.ca_certs is None


def test_build_config_from_values_enables_verification_with_http_ca():
    """Provided AKV CA data should enable cert verification in built config."""
    fake = FakeAKV()
    mgr = ElasticConnectionManager(akv=fake)
    cfg = mgr._build_config_from_values("http://es", "u", "p", "pem")
    assert cfg is not None
    assert cfg.verify_certs is True
    assert cfg.ca_certs == "pem"


@pytest.mark.asyncio
async def test_load_record_from_akv_cached_and_save_async(monkeypatch):
    """Cached record load should build versions and async save should invalidate."""
    fake = FakeAKV()
    mgr = ElasticConnectionManager(akv=fake)

    async def _payload(name: str, **kwargs):
        return {
            "found": True,
            "value": {
                "es-url": "http://es",
                "es-user": "u",
                "es-password": "p",
                "es-http-ca": "pem",
                "es-admin-email": "ops@example.com",
            }[name],
            "version": f"v-{name}",
            "content_type": None,
        }

    monkeypatch.setattr(mgr, "get_secret_payload_cached", _payload)
    rec_version = await mgr.load_record_from_akv_cached()
    assert rec_version is not None
    rec, version = rec_version
    assert rec.config.host == "http://es"
    assert "es-url:v-es-url" in version

    invalidate = AsyncMock(return_value=None)
    monkeypatch.setattr(mgr, "invalidate_secret_caches", invalidate)
    monkeypatch.setattr(mgr, "save_record_to_akv", lambda rec: "v-combined")
    cfg = MagicMock()
    cfg.host = "http://es"
    cfg.hosts = ["http://es"]
    cfg.basic_user = "u"
    cfg.basic_pass = "p"
    cfg.ca_certs = "pem"
    rec = MagicMock()
    rec.config = cfg
    rec.admin_email = "ops@example.com"
    out = await mgr.save_record_to_akv_async(rec)
    assert out == "v-combined"
    invalidate.assert_awaited_once()

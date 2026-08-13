# tests/test_managers/test_elastic_connection_manager.py
"""Unit tests for ElasticConnectionManager."""

import asyncio
import os
import pathlib
from dataclasses import dataclass
from typing import Any
from unittest.mock import MagicMock

import pytest

from app.managers.elastic_connection_manager import ElasticConnectionManager


class DummyES:
    """A very small async ES client double with tweakable behavior per instance."""

    instances = []

    def __init__(self, **kwargs):
        """Initialize DummyES and record kwargs."""
        self.kwargs = kwargs
        self._ping_result: Any = True  # bool or Exception
        self._info_result: Any = {"cluster_name": "dummy"}  # dict or Exception or None
        self.closed = False
        DummyES.instances.append(self)

    async def ping(self):
        """Return the configured ping result or raise."""
        if isinstance(self._ping_result, Exception):
            raise self._ping_result
        return self._ping_result

    async def info(self):
        """Return the configured info result or raise."""
        if isinstance(self._info_result, Exception):
            raise self._info_result
        return self._info_result

    async def close(self):
        """Mark as closed; no-op if already closed."""
        # simulate idempotent close
        self.closed = True


@pytest.fixture(autouse=True)
def _reset_dummy_es_instances():
    """Reset DummyES.instances before and after each test."""
    DummyES.instances = []
    yield
    DummyES.instances = []


@pytest.fixture
def manager(monkeypatch):
    """Return ElasticConnectionManager with DummyES patched in."""
    # Use our DummyES for all tests
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.AsyncElasticsearch", DummyES
    )
    return ElasticConnectionManager()


def make_cfg(kwargs: dict[str, Any]) -> MagicMock:
    """Make a MagicMock ElasticConfig with client_kwargs returning given dict."""
    cfg = MagicMock()
    cfg.client_kwargs.return_value = kwargs
    return cfg


def test_is_ready_and_client_property_when_unset(manager: ElasticConnectionManager):
    """Test is_ready and client property when unset."""
    assert manager.is_ready() is False
    with pytest.raises(RuntimeError, match="Elasticsearch client not configured"):
        _ = manager.client


@pytest.mark.asyncio
async def test_wait_ready_unblocks_after_apply(manager: ElasticConnectionManager):
    """Test wait_ready unblocks after apply_connection."""
    cfg = make_cfg({"hosts": ["http://localhost:9200"]})
    # Ensure ping succeeds by default (DummyES default is True)
    waiter_done = False

    async def waiter():
        nonlocal waiter_done
        await manager.wait_ready()
        waiter_done = True

    task = asyncio.create_task(waiter())
    await asyncio.sleep(0)  # let waiter start and block

    await manager.apply_connection(cfg)
    await task

    assert waiter_done is True
    assert manager.is_ready() is True
    assert manager.config is cfg
    assert isinstance(manager.client, DummyES)


@pytest.mark.asyncio
async def test_test_connection_success_with_info(manager: ElasticConnectionManager):
    """Test test_connection returns info on success."""
    cfg = make_cfg({"a": 1})
    out = await manager.test_connection(cfg)

    # A temporary client should have been created and closed
    assert len(DummyES.instances) == 1
    temp = DummyES.instances[0]
    assert temp.closed is True

    assert out["ok"] is True
    assert out["info"] == {"cluster_name": "dummy"}


@pytest.mark.asyncio
async def test_test_connection_ping_false_suppresses_info(
    manager: ElasticConnectionManager,
):
    """Test test_connection returns None info if ping is False."""
    cfg = make_cfg({"x": "y"})
    # Configure the instance created inside test_connection to return False
    orig_cls = DummyES

    def factory(**kwargs):
        inst = orig_cls(**kwargs)
        inst._ping_result = False
        inst._info_result = {"should_not_be_called": True}
        return inst

    with pytest.MonkeyPatch.context() as mp:
        mp.setattr(
            "app.managers.elastic_connection_manager.AsyncElasticsearch", factory
        )
        out = await manager.test_connection(cfg)

    assert out["ok"] is False
    assert out["info"] is None
    # Ensure temp client closed
    assert any(getattr(i, "closed", False) for i in DummyES.instances)


@pytest.mark.asyncio
async def test_test_connection_info_raises_is_propagated(
    manager: ElasticConnectionManager,
):
    """info() exceptions propagate from test_connection when ping is True."""
    cfg = make_cfg({"z": 3})

    def factory(**kwargs):
        inst = DummyES(**kwargs)
        inst._ping_result = True
        inst._info_result = RuntimeError("info boom")
        return inst

    with pytest.MonkeyPatch.context() as mp:
        mp.setattr(
            "app.managers.elastic_connection_manager.AsyncElasticsearch", factory
        )
        with pytest.raises(RuntimeError) as exc:
            await manager.test_connection(cfg)
        assert "info boom" in str(exc.value)


@pytest.mark.asyncio
async def test_apply_connection_success_sets_client_and_closes_old(
    monkeypatch, manager
):
    """Test apply_connection sets client and closes old client."""
    logger = MagicMock()
    monkeypatch.setattr("app.managers.elastic_connection_manager.logger", logger)

    cfg1 = make_cfg({"hosts": ["http://es1"]})
    cfg2 = make_cfg({"hosts": ["http://es2"]})

    # First apply (no old client)
    await manager.apply_connection(cfg1)
    assert manager.is_ready() is True
    assert manager.config is cfg1
    first = manager.client
    assert isinstance(first, DummyES)
    assert first.closed is False

    # Second apply should close the old client and swap
    await manager.apply_connection(cfg2)
    second = manager.client
    assert second is not first
    assert first.closed is True  # old was closed
    assert second.closed is False
    assert manager.config is cfg2

    # Logged once per successful apply
    assert logger.info.call_count == 2
    assert any(
        "applied successfully" in str(args[0]) for args, _ in logger.info.call_args_list
    )


@pytest.mark.asyncio
async def test_apply_connection_ping_false_raises_and_closes_new(
    manager: ElasticConnectionManager,
):
    """Test apply_connection raises if ping is False and closes new client."""
    cfg = make_cfg({"hosts": ["http://bad"]})

    def factory(**kwargs):
        inst = DummyES(**kwargs)
        inst._ping_result = False
        return inst

    with pytest.MonkeyPatch.context() as mp:
        mp.setattr(
            "app.managers.elastic_connection_manager.AsyncElasticsearch", factory
        )
        with pytest.raises(RuntimeError, match="ping failed"):
            await manager.apply_connection(cfg)

    # Ensure that the just-created client was closed on failure
    assert any(i.closed for i in DummyES.instances)
    assert manager.is_ready() is False


@pytest.mark.asyncio
async def test_apply_connection_ping_raises_exception_and_closes_new(
    manager: ElasticConnectionManager,
):
    """Test apply_connection raises if ping raises exception and closes new client."""
    cfg = make_cfg({"hosts": ["http://boom"]})

    def factory(**kwargs):
        inst = DummyES(**kwargs)
        inst._ping_result = RuntimeError("ping boom")
        return inst

    with pytest.MonkeyPatch.context() as mp:
        mp.setattr(
            "app.managers.elastic_connection_manager.AsyncElasticsearch", factory
        )
        with pytest.raises(RuntimeError, match="ping boom"):
            await manager.apply_connection(cfg)

    assert any(i.closed for i in DummyES.instances)
    assert manager.is_ready() is False


# ---------- Materializing CA certs & kwargs plumbing ----------


def test_materialize_ca_certs_returns_existing_path(
    manager: ElasticConnectionManager, tmp_path
):
    """Test _materialize_ca_certs returns existing path."""
    file = tmp_path / "ca.pem"
    file.write_text("CERT")
    out = manager._materialize_ca_certs(str(file))
    assert out == str(file)


def test_materialize_ca_certs_writes_pem_and_caches(
    monkeypatch, manager: ElasticConnectionManager
):
    """Test _materialize_ca_certs writes PEM and caches the result."""
    pem = """-----BEGIN CERTIFICATE-----
MIIB...snip...
-----END CERTIFICATE-----"""

    # Spy on chmod but don't require it to be called (file might already exist)
    chmod_calls: list[str] = []

    def fake_chmod(path, mode):
        chmod_calls.append(str(path))

    monkeypatch.setattr(os, "chmod", fake_chmod)

    # First materialization: returns a path and writes content if not already present
    out1 = manager._materialize_ca_certs(pem)
    assert out1 is not None
    p1 = pathlib.Path(out1)
    assert p1.exists()
    assert p1.read_text().strip().startswith("-----BEGIN CERTIFICATE-----")

    # Second materialization should return the same cached path
    out2 = manager._materialize_ca_certs(pem)
    assert out2 == out1


def test_materialize_ca_certs_non_pem_passthrough(manager: ElasticConnectionManager):
    """Test _materialize_ca_certs passes through non-PEM values."""
    # Not a file; not PEM — should pass through unchanged
    out = manager._materialize_ca_certs("not-a-pem-value")
    assert out == "not-a-pem-value"


def test_client_kwargs_with_materialized_certs(
    manager: ElasticConnectionManager, tmp_path, monkeypatch
):
    """Test _client_kwargs_with_materialized_certs uses materialized certs."""
    pem = """-----BEGIN CERTIFICATE-----
abc
-----END CERTIFICATE-----"""
    # Force materialization path to a deterministic file by spying on helper
    fake_path = tmp_path / "X.pem"
    fake_path.write_text("abc")

    def fake_materialize(x):
        assert x == pem
        return str(fake_path)

    monkeypatch.setattr(manager, "_materialize_ca_certs", fake_materialize)
    cfg = make_cfg({"ca_certs": pem, "hosts": ["http://h"]})
    kw = manager._client_kwargs_with_materialized_certs(cfg)
    assert kw["ca_certs"] == str(fake_path)
    assert kw["hosts"] == ["http://h"]


# ---------- AKV interactions ----------


@dataclass
class StandInElasticConfig:
    """Dataclass for stand-in Elasticsearch config."""

    hosts: list
    basic_user: str
    basic_pass: str
    ca_certs: str | None
    verify_certs: bool
    request_timeout: float

    def client_kwargs(self):
        """Return client keyword arguments as a dict."""
        return {
            "hosts": self.hosts,
            "basic_auth": (self.basic_user, self.basic_pass),
            "ca_certs": self.ca_certs,
            "verify_certs": self.verify_certs,
            "request_timeout": self.request_timeout,
        }


@dataclass
class StandInElasticConfigRecord:
    """Dataclass for stand-in Elasticsearch config record."""

    admin_email: str
    config: StandInElasticConfig


class FakeAKV:
    """Minimal in-memory AKV stub."""

    def __init__(self):
        """Initialize FakeAKV."""
        self._store: dict[str, tuple[Any, str]] = {}
        self._version_counter = 0

    def get_json(self, name, model=None, use_cache=True):
        """Get JSON value from AKV store."""
        # model is ignored here; tests will monkeypatch the model type for isinstance
        return self._store.get(name)

    def set_json(self, name, value, tags=None):
        """Set JSON value in AKV store and return version."""
        self._version_counter += 1
        version = f"v{self._version_counter}"
        self._store[name] = (value, version)
        return version

    def exists(self, name):
        """Check if a name exists in AKV store."""
        return name in self._store


def test_build_default_config_from_settings(monkeypatch):
    """Manager builds ElasticConfig using host= from settings."""
    # Patch settings referenced inside the manager module
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.settings",
        type(
            "S",
            (),
            dict(
                ELASTICSEARCH_HOST="http://s-es:9200",
                ELASTICSEARCH_USER="u",
                ELASTICSEARCH_PASSWORD="p",
                ELASTICSEARCH_CA_PATH="/tmp",
                AKV_VAULT_NAME="vault",
                AKV_SECRET_NAME="elastic-config",
            ),
        ),
    )

    mgr = ElasticConnectionManager()
    cfg = mgr.build_default_config_from_settings()

    # Assert normalized model
    assert cfg.host == "http://s-es:9200"
    assert cfg.hosts == ["http://s-es:9200"]
    assert cfg.basic_user == "u"
    assert cfg.basic_pass == "p"
    assert cfg.ca_certs == "/tmp"

    # And the ES kwargs are correct
    kw = cfg.client_kwargs()
    assert kw["hosts"] == ["http://s-es:9200"]
    assert kw["basic_auth"] == ("u", "p")
    assert kw["ca_certs"] == "/tmp"


def test_akv_load_record_none(monkeypatch):
    """load_record_from_akv returns None when secret exists but no record is stored."""
    fake = FakeAKV()
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.ElasticConfigRecord",
        StandInElasticConfigRecord,
    )
    mgr = ElasticConnectionManager(akv=fake, akv_secret_name="secret")
    # Stub helper even if it doesn't exist on the instance
    monkeypatch.setattr(mgr, "_ensure_akv", lambda: fake, raising=False)
    assert mgr.load_record_from_akv() is None


def test_akv_load_record_success(monkeypatch):
    """load_record_from_akv returns (record, version) when present."""
    fake = FakeAKV()
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.ElasticConfigRecord",
        StandInElasticConfigRecord,
    )
    mgr = ElasticConnectionManager(akv=fake, akv_secret_name="secret")
    monkeypatch.setattr(mgr, "_ensure_akv", lambda: fake, raising=False)

    rec = StandInElasticConfigRecord(
        admin_email="a@b.c",
        config=StandInElasticConfig(
            hosts=["h"],
            basic_user="u",
            basic_pass="p",
            ca_certs=None,
            verify_certs=True,
            request_timeout=1.0,
        ),
    )
    v = fake.set_json("secret", rec)
    got_rec, got_v = mgr.load_record_from_akv()
    assert got_v == v
    assert got_rec == rec


def test_akv_save_and_exists(monkeypatch):
    """save_record_to_akv returns version and record_exists_in_akv sees it."""
    fake = FakeAKV()
    mgr = ElasticConnectionManager(akv=fake, akv_secret_name="sec")
    monkeypatch.setattr(mgr, "_ensure_akv", lambda: fake, raising=False)

    rec = StandInElasticConfigRecord(
        admin_email="x@y.z",
        config=StandInElasticConfig(
            hosts=["h"],
            basic_user="u",
            basic_pass="p",
            ca_certs=None,
            verify_certs=True,
            request_timeout=1.0,
        ),
    )

    v = mgr.save_record_to_akv(rec)
    assert v.startswith("v")
    assert mgr.record_exists_in_akv() is True


def test_akv_methods_raise_when_secret_missing(monkeypatch):
    """When akv_secret_name is falsy, AKV methods must raise."""
    fake = FakeAKV()
    # Make settings.AKV_SECRET_NAME falsy so the ctor doesn't fill it
    monkeypatch.setattr(
        "app.managers.elastic_connection_manager.settings",
        type("S", (), dict(AKV_VAULT_NAME="v", AKV_SECRET_NAME="")),
    )
    mgr = ElasticConnectionManager(akv=fake, akv_secret_name=None)

    with pytest.raises(RuntimeError, match="AKV not configured"):
        mgr.record_exists_in_akv()
    with pytest.raises(RuntimeError, match="AKV not configured"):
        mgr.load_record_from_akv()
    with pytest.raises(RuntimeError, match="AKV not configured"):
        mgr.save_record_to_akv(StandInElasticConfigRecord("a@b.c", None))

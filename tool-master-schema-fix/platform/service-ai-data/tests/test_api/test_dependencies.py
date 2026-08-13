"""Tests for FastAPI dependency helpers in app.api.dependencies."""

import pytest
from dependency_injector import providers
from fastapi import HTTPException

from app.api import dependencies
from app.core import container as container_mod
from app.core.container import build_container, configure_runtime_container


@pytest.fixture
def runtime_container():
    """Provide a configured container whose providers can be overridden."""
    container = build_container(
        {
            "AKV_MODE": "stub",
            "CONNECTIONS_MODE": "stub",
            "FEATURE_FLAGS_MODE": "stub",
        }
    )
    configure_runtime_container(container)
    try:
        yield container
    finally:
        container.akv_manager.reset_override()
        container.akv_service.reset_override()
        container.connections_client.reset_override()
        container.sql_runner_service.reset_override()
        container.sql_runner_manager.reset_override()
        container.filesystem_service.reset_override()
        container.filesystem_manager.reset_override()
        container_mod._container = None


@pytest.mark.asyncio
async def test_get_elastic_service_raises_503_when_not_ready(monkeypatch):
    """get_elastic_service raises 503 if ecm not ready."""
    monkeypatch.setattr(dependencies.ecm, "is_ready", lambda: False)
    with pytest.raises(HTTPException) as ei:
        await dependencies.get_elastic_service()
    assert ei.value.status_code == 503
    assert "not configured" in ei.value.detail


@pytest.mark.asyncio
async def test_get_elastic_service_returns_service_when_ready(monkeypatch):
    """get_elastic_service returns ElasticService constructed with ecm.client."""
    # Make the manager "ready" and provide a backing client
    monkeypatch.setattr(dependencies.ecm, "is_ready", lambda: True)
    monkeypatch.setattr(dependencies.ecm, "_client", "CLIENT")  # <- set backing field

    # Capture constructor argument
    constructed = {}

    class DummyElasticService:
        def __init__(self, client):
            constructed["client"] = client
            self.client = client

    monkeypatch.setattr(dependencies, "ElasticService", DummyElasticService)
    svc = await dependencies.get_elastic_service()
    assert isinstance(svc, DummyElasticService)
    assert constructed["client"] == "CLIENT"
    assert svc.client == "CLIENT"


def test_get_data_manager_wraps_provided_elastic_service(monkeypatch):
    """get_data_manager returns DataManager constructed with provided ElasticService."""
    captured = {}

    class DummyDM:
        def __init__(self, es):
            captured["es"] = es

    monkeypatch.setattr(dependencies, "DataManager", DummyDM)
    es_sentinel = object()
    dm = dependencies.get_data_manager(es=es_sentinel)
    assert isinstance(dm, DummyDM)
    assert captured["es"] is es_sentinel


def test_get_akv_manager_returns_container_provider(runtime_container):
    """get_akv_manager returns the configured container provider."""
    manager = object()
    runtime_container.akv_manager.override(providers.Object(manager))

    assert dependencies.get_akv_manager() is manager


def test_get_akv_manager_fallback_returns_manager_with_akv_service(monkeypatch):
    """get_akv_manager fallback constructs AKVManager with configured AKV."""
    container_mod._container = None
    akv_service_sentinel = object()
    monkeypatch.setattr(dependencies.ecm, "_akv", akv_service_sentinel)

    captured = {}

    class DummyAKVManager:
        def __init__(self, akv_service):
            captured["akv_service"] = akv_service

    monkeypatch.setattr(dependencies, "AKVManager", DummyAKVManager)
    manager = dependencies.get_akv_manager()
    assert isinstance(manager, DummyAKVManager)
    assert captured["akv_service"] is akv_service_sentinel


def test_get_connections_service_client_returns_container_provider(runtime_container):
    """get_connections_service_client returns the configured provider."""
    client = object()
    runtime_container.connections_client.override(providers.Object(client))

    assert dependencies.get_connections_service_client() is client


def test_get_connections_service_client_constructs_client_without_container(
    monkeypatch,
):
    """get_connections_service_client falls back to constructing a client."""
    container_mod._container = None
    constructed = {"count": 0}

    class DummyConnectionsClient:
        def __init__(self):
            constructed["count"] += 1

    monkeypatch.setattr(
        dependencies, "ConnectionsServiceClient", DummyConnectionsClient
    )

    client = dependencies.get_connections_service_client()
    assert isinstance(client, DummyConnectionsClient)
    assert constructed["count"] == 1


def test_get_sql_runner_service_returns_container_provider(runtime_container):
    """get_sql_runner_service returns the configured provider."""
    service = object()
    runtime_container.sql_runner_service.override(providers.Object(service))

    assert dependencies.get_sql_runner_service() is service


def test_get_sql_runner_service_constructs_service_with_echo_false(monkeypatch):
    """get_sql_runner_service falls back to SQLRunnerService(engine_echo=False)."""
    container_mod._container = None
    captured = {}

    class DummySQLRunnerService:
        def __init__(self, *, engine_echo: bool = False):
            captured["engine_echo"] = engine_echo

    monkeypatch.setattr(dependencies, "SQLRunnerService", DummySQLRunnerService)

    svc = dependencies.get_sql_runner_service()
    assert isinstance(svc, DummySQLRunnerService)
    assert captured["engine_echo"] is False


def test_get_sql_runner_manager_returns_container_provider(runtime_container):
    """get_sql_runner_manager returns the configured provider."""
    manager = object()
    runtime_container.sql_runner_manager.override(providers.Object(manager))

    assert dependencies.get_sql_runner_manager() is manager


def test_get_sql_runner_manager_wires_service_client_and_policy(monkeypatch):
    """get_sql_runner_manager fallback wires service, client, and policy."""
    container_mod._container = None
    # Sentinels returned by dependency helpers
    sql_service_sentinel = object()
    connections_client_sentinel = object()

    monkeypatch.setattr(
        dependencies, "get_sql_runner_service", lambda: sql_service_sentinel
    )
    monkeypatch.setattr(
        dependencies,
        "get_connections_service_client",
        lambda: connections_client_sentinel,
    )

    # Capture how SQLPolicy and SQLRunnerManager are constructed
    policy_captured = {}
    manager_captured = {}

    class DummyPolicy:
        def __init__(self, *, require_limit: bool, max_limit: int, max_sql_chars: int):
            policy_captured["require_limit"] = require_limit
            policy_captured["max_limit"] = max_limit
            policy_captured["max_sql_chars"] = max_sql_chars

    class DummyManager:
        def __init__(self, *, sql_service, connections_client, policy):
            manager_captured["sql_service"] = sql_service
            manager_captured["connections_client"] = connections_client
            manager_captured["policy"] = policy

    monkeypatch.setattr(dependencies, "SQLPolicy", DummyPolicy)
    monkeypatch.setattr(dependencies, "SQLRunnerManager", DummyManager)

    mgr = dependencies.get_sql_runner_manager()
    assert isinstance(mgr, DummyManager)

    # Policy values match dependency function
    assert policy_captured["require_limit"] is True
    assert policy_captured["max_limit"] == 50_000
    assert policy_captured["max_sql_chars"] == 100_000

    # Manager wiring uses our dependency helper outputs + created policy instance
    assert manager_captured["sql_service"] is sql_service_sentinel
    assert manager_captured["connections_client"] is connections_client_sentinel
    assert isinstance(manager_captured["policy"], DummyPolicy)


def test_get_filesystem_service_returns_container_provider(runtime_container):
    """get_filesystem_service returns the configured provider."""
    service = object()
    runtime_container.filesystem_service.override(providers.Object(service))

    assert dependencies.get_filesystem_service() is service


def test_get_filesystem_service_constructs_service(monkeypatch):
    """get_filesystem_service falls back to constructing FilesystemService."""
    container_mod._container = None
    constructed = {"count": 0}

    class DummyFilesystemService:
        def __init__(self):
            constructed["count"] += 1

    monkeypatch.setattr(dependencies, "FilesystemService", DummyFilesystemService)
    svc = dependencies.get_filesystem_service()
    assert isinstance(svc, DummyFilesystemService)
    assert constructed["count"] == 1


def test_get_filesystem_manager_returns_container_provider(runtime_container):
    """get_filesystem_manager returns the configured provider."""
    manager = object()
    runtime_container.filesystem_manager.override(providers.Object(manager))

    assert (
        dependencies.get_filesystem_manager(
            connections_client=object(), filesystem_service=object()
        )
        is manager
    )


def test_get_filesystem_manager_wires_all_deps(monkeypatch):
    """get_filesystem_manager fallback wires dependencies correctly."""
    container_mod._container = None
    connections_client_sentinel = object()
    filesystem_service_sentinel = object()

    captured = {}

    class DummyFilesystemManager:
        def __init__(self, *, connections_client, filesystem_service):
            captured["connections_client"] = connections_client
            captured["filesystem_service"] = filesystem_service

    monkeypatch.setattr(dependencies, "FilesystemManager", DummyFilesystemManager)

    mgr = dependencies.get_filesystem_manager(
        connections_client=connections_client_sentinel,
        filesystem_service=filesystem_service_sentinel,
    )

    assert isinstance(mgr, DummyFilesystemManager)
    assert captured["connections_client"] is connections_client_sentinel
    assert captured["filesystem_service"] is filesystem_service_sentinel


def test_get_akv_manager_raises_if_provider_fails(runtime_container):
    """get_akv_manager propagates exceptions raised by its provider."""

    def _raise():
        raise RuntimeError("AKV manager failed to initialise")

    runtime_container.akv_manager.override(providers.Callable(_raise))

    with pytest.raises(RuntimeError, match="AKV manager failed to initialise"):
        dependencies.get_akv_manager()


def test_get_akv_service_returns_container_provider(runtime_container):
    """get_akv_service returns the configured container provider."""
    akv_service = object()
    runtime_container.akv_service.override(providers.Object(akv_service))

    assert dependencies.get_akv_service() is akv_service


def test_get_akv_service_constructs_akv_service_without_container(monkeypatch):
    """get_akv_service falls back to constructing AKVService."""
    container_mod._container = None
    constructed = {"count": 0}

    class DummyAKVService:
        def __init__(self):
            constructed["count"] += 1

    monkeypatch.setattr(dependencies, "AKVService", DummyAKVService)
    svc = dependencies.get_akv_service()
    assert isinstance(svc, DummyAKVService)
    assert constructed["count"] == 1

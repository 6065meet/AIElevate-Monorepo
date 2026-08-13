import pytest
from redis import exceptions as redis_exceptions

from library_ai_redis_client import client as client_module
from library_ai_redis_client.client import (
    RedisConfigurationError,
    RedisManager,
    RedisUnavailableError,
)
from library_ai_redis_client.core.config import Settings


class DummyClient:
    """Simple async client stub for manager tests."""

    def __init__(self) -> None:
        """Initialize dummy client state."""
        self.closed = False

    async def ping(self) -> bool:
        """Return successful ping response."""
        return True

    async def aclose(self) -> None:
        """Mark client as closed."""
        self.closed = True


class DummyClientCloseOnly:
    """Client stub exposing only close() as awaitable."""

    def __init__(self) -> None:
        """Initialize close-only client state."""
        self.closed = False

    async def ping(self) -> bool:
        """Return successful ping response."""
        return True

    async def close(self) -> None:
        """Mark client as closed via close method."""
        self.closed = True


class DummyPool:
    """Pool stub exposing async disconnect."""

    def __init__(self) -> None:
        """Initialize pool disconnect state."""
        self.disconnected = False

    async def disconnect(self, inuse_connections: bool = False) -> None:
        """Mark pool as disconnected."""
        self.disconnected = inuse_connections


class DummyClientWithPool:
    """Client stub exposing connection_pool without close methods."""

    def __init__(self) -> None:
        """Initialize pool-backed client."""
        self.connection_pool = DummyPool()

    async def ping(self) -> bool:
        """Return successful ping response."""
        return True


@pytest.mark.asyncio
async def test_manager_init_standalone(monkeypatch: pytest.MonkeyPatch) -> None:
    """Validate manager uses standalone builder for standalone mode."""
    dummy = DummyClient()

    def build_standalone(_settings: Settings) -> DummyClient:
        return dummy

    def build_cluster(_settings: Settings) -> DummyClient:
        raise AssertionError("cluster builder should not be called")

    monkeypatch.setattr(client_module, "_build_standalone_client", build_standalone)
    monkeypatch.setattr(client_module, "_build_cluster_client", build_cluster)

    manager = RedisManager(Settings(REDIS_MODE="standalone"))
    assert manager.client is dummy
    assert await manager.ping() is True


def test_manager_init_cluster(monkeypatch: pytest.MonkeyPatch) -> None:
    """Validate manager uses cluster builder for cluster mode."""
    dummy = DummyClient()

    def build_cluster(_settings: Settings) -> DummyClient:
        return dummy

    monkeypatch.setattr(client_module, "_build_cluster_client", build_cluster)
    monkeypatch.setattr(
        client_module,
        "_build_standalone_client",
        lambda _settings: (_ for _ in ()).throw(AssertionError("wrong builder")),
    )

    manager = RedisManager(
        Settings(REDIS_MODE="cluster", REDIS_CLUSTER_NODES="127.0.0.1:6379")
    )
    assert manager.client is dummy


def test_manager_init_maps_configuration_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Validate configuration failures map to RedisConfigurationError."""

    def broken(_settings: Settings) -> DummyClient:
        raise ValueError("bad settings")

    monkeypatch.setattr(client_module, "_build_standalone_client", broken)

    with pytest.raises(RedisConfigurationError):
        RedisManager(Settings(REDIS_MODE="standalone"))


def test_manager_init_maps_unavailable_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Validate redis connectivity failures map to RedisUnavailableError."""

    def broken(_settings: Settings) -> DummyClient:
        raise redis_exceptions.ConnectionError("down")

    monkeypatch.setattr(client_module, "_build_standalone_client", broken)

    with pytest.raises(RedisUnavailableError):
        RedisManager(Settings(REDIS_MODE="standalone"))


def test_manager_init_maps_generic_error(monkeypatch: pytest.MonkeyPatch) -> None:
    """Validate unknown initialization failures map to RuntimeError."""

    def broken(_settings: Settings) -> DummyClient:
        raise RuntimeError("unexpected")

    monkeypatch.setattr(client_module, "_build_standalone_client", broken)

    with pytest.raises(RuntimeError):
        RedisManager(Settings(REDIS_MODE="standalone"))


@pytest.mark.asyncio
async def test_manager_close_prefers_aclose(monkeypatch: pytest.MonkeyPatch) -> None:
    """Validate close uses aclose path and remains idempotent."""
    dummy = DummyClient()
    monkeypatch.setattr(client_module, "_build_standalone_client", lambda _s: dummy)

    manager = RedisManager(Settings(REDIS_MODE="standalone"))
    await manager.close()
    assert dummy.closed is True
    await manager.close()


@pytest.mark.asyncio
async def test_manager_close_uses_close(monkeypatch: pytest.MonkeyPatch) -> None:
    """Validate close falls back to close() when aclose is unavailable."""
    dummy = DummyClientCloseOnly()
    monkeypatch.setattr(client_module, "_build_standalone_client", lambda _s: dummy)

    manager = RedisManager(Settings(REDIS_MODE="standalone"))
    await manager.close()
    assert dummy.closed is True


@pytest.mark.asyncio
async def test_manager_close_uses_pool_disconnect(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Validate close uses pool disconnect as final fallback."""
    dummy = DummyClientWithPool()
    monkeypatch.setattr(client_module, "_build_standalone_client", lambda _s: dummy)

    manager = RedisManager(Settings(REDIS_MODE="standalone"))
    await manager.close()
    assert dummy.connection_pool.disconnected is True


@pytest.mark.asyncio
async def test_manager_close_maps_redis_error(monkeypatch: pytest.MonkeyPatch) -> None:
    """Validate close maps connectivity failures to RedisUnavailableError."""

    class FailingClient(DummyClient):
        async def aclose(self) -> None:
            raise redis_exceptions.TimeoutError("timeout")

    dummy = FailingClient()
    monkeypatch.setattr(client_module, "_build_standalone_client", lambda _s: dummy)

    manager = RedisManager(Settings(REDIS_MODE="standalone"))
    with pytest.raises(RedisUnavailableError):
        await manager.close()


def test_common_connection_kwargs_includes_optional_fields() -> None:
    """Validate connection kwargs include optional auth and SSL values."""
    settings = Settings(
        REDIS_USERNAME="u",
        REDIS_PASSWORD="p",
        REDIS_SSL=True,
        REDIS_SSL_CERT_REQS="required",
    )
    kwargs = client_module._common_connection_kwargs(settings, include_ssl=True)
    assert kwargs["username"] == "u"
    assert kwargs["password"] == "p"
    assert kwargs["ssl"] is True
    assert kwargs["ssl_cert_reqs"] == "required"


def test_common_connection_kwargs_omits_ssl_when_disabled_for_mode() -> None:
    """Validate caller can suppress SSL kwargs for incompatible constructors."""
    settings = Settings(
        REDIS_USERNAME="u",
        REDIS_PASSWORD="p",
        REDIS_SSL=True,
        REDIS_SSL_CERT_REQS="required",
    )
    kwargs = client_module._common_connection_kwargs(settings, include_ssl=False)
    assert kwargs["username"] == "u"
    assert kwargs["password"] == "p"
    assert "ssl" not in kwargs
    assert "ssl_cert_reqs" not in kwargs


def test_normalize_standalone_url_upgrades_to_rediss() -> None:
    """Validate REDIS_SSL upgrades redis:// URLs to rediss://."""
    settings = Settings(REDIS_URL="redis://localhost:6379/0", REDIS_SSL=True)
    url, include_ssl = client_module._normalize_standalone_url(settings)
    assert url == "rediss://localhost:6379/0"
    assert include_ssl is True


def test_normalize_standalone_url_keeps_redis_without_ssl() -> None:
    """Validate non-SSL redis URLs remain unchanged."""
    settings = Settings(REDIS_URL="redis://localhost:6379/0", REDIS_SSL=False)
    url, include_ssl = client_module._normalize_standalone_url(settings)
    assert url == "redis://localhost:6379/0"
    assert include_ssl is False


def test_parse_cluster_nodes_valid() -> None:
    """Validate cluster node parser handles valid host-port list."""
    nodes = client_module._parse_cluster_nodes("a:6379,b:6380")
    assert len(nodes) == 2


def test_parse_cluster_nodes_invalid_entry() -> None:
    """Validate cluster node parser rejects invalid node format."""
    with pytest.raises(ValueError):
        client_module._parse_cluster_nodes("invalid")


def test_parse_cluster_nodes_empty() -> None:
    """Validate cluster node parser rejects empty node list."""
    with pytest.raises(ValueError):
        client_module._parse_cluster_nodes(" , ")


def test_build_cluster_client_requires_nodes() -> None:
    """Validate cluster builder requires startup nodes configuration."""
    with pytest.raises(ValueError):
        client_module._build_cluster_client(Settings(REDIS_MODE="cluster"))

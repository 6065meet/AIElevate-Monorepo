"""Async Redis client manager with explicit pooling and timeout controls."""

from __future__ import annotations

import inspect
from typing import Any
from urllib.parse import urlsplit, urlunsplit

import redis.asyncio as redis
from redis import exceptions as redis_exceptions
from redis.asyncio.cluster import ClusterNode, RedisCluster

from library_ai_redis_client.core.config import Settings
from library_ai_redis_client.core.config import settings as env_settings


class RedisConfigurationError(ValueError):
    """Raised when Redis settings are invalid for client construction."""


class RedisUnavailableError(RuntimeError):
    """Raised when Redis is unavailable during initialization or teardown."""


class RedisManager:
    """Own async Redis client construction and lifecycle.

    The manager centralizes Redis connection creation with explicit timeout,
    pooling, and health-check behavior while still exposing the raw client
    through `.client` for advanced operations.
    """

    def __init__(self, settings: Settings | None = None) -> None:
        """Initialize an async Redis manager.

        Args:
            settings: Optional settings override. When omitted, package-level
                `env_settings` values are used.

        Raises:
            RuntimeError: If Redis client initialization fails.

        """
        runtime_settings = settings if settings is not None else env_settings

        try:
            mode = runtime_settings.REDIS_MODE.lower()
            if mode == "cluster":
                client = _build_cluster_client(runtime_settings)
                is_cluster = True
            else:
                client = _build_standalone_client(runtime_settings)
                is_cluster = False

            self._client = client
            self._settings = runtime_settings
            self._is_cluster = is_cluster
            self._closed = False
        except (ValueError, TypeError) as exc:
            raise RedisConfigurationError(
                "Redis client configuration is invalid"
            ) from exc
        except (redis_exceptions.RedisError, OSError, TimeoutError) as exc:
            raise RedisUnavailableError(
                "Redis client init failed due to connectivity issues"
            ) from exc
        except Exception as exc:  # noqa: BLE001
            raise RuntimeError("Redis client init failed") from exc

    @property
    def client(self) -> redis.Redis | RedisCluster:
        """Expose the underlying async redis-py client.

        Returns:
            redis.Redis | RedisCluster: Raw async Redis client instance.

        """
        return self._client

    @property
    def settings(self) -> Settings:
        """Return settings used for this manager.

        Returns:
            Settings: Active settings object.

        """
        return self._settings

    async def ping(self) -> bool:
        """Ping Redis for a quick health check.

        Returns:
            bool: True when Redis responds successfully.

        """
        return bool(await self._client.ping())

    async def close(self) -> None:
        """Close async Redis connections safely.

        This method is idempotent and can be awaited multiple times.
        """
        if self._closed:
            return

        try:
            close_method = getattr(self._client, "aclose", None)
            if callable(close_method):
                await close_method()
            else:
                close_method = getattr(self._client, "close", None)
                if callable(close_method):
                    maybe_result = close_method()
                    if inspect.isawaitable(maybe_result):
                        await maybe_result
                else:
                    pool = getattr(self._client, "connection_pool", None)
                    if pool is not None:
                        disconnect = getattr(pool, "disconnect", None)
                        if callable(disconnect):
                            maybe_result = disconnect(inuse_connections=True)
                            if inspect.isawaitable(maybe_result):
                                await maybe_result
        except (redis_exceptions.RedisError, OSError, TimeoutError) as exc:
            raise RedisUnavailableError(
                "Redis client close failed due to connectivity issues"
            ) from exc

        self._closed = True


def _common_connection_kwargs(
    runtime_settings: Settings,
    *,
    include_ssl: bool,
) -> dict[str, Any]:
    """Build shared Redis connection keyword arguments.

    Args:
        runtime_settings: Active settings object.
        include_ssl: Whether to include SSL kwargs, which may be incompatible with certain URL schemes.

    Returns:
        dict[str, Any]: Connection kwargs used during client construction.

    """  # noqa: E501
    kwargs: dict[str, Any] = {
        "socket_timeout": runtime_settings.REDIS_SOCKET_TIMEOUT_S,
        "socket_connect_timeout": runtime_settings.REDIS_CONNECT_TIMEOUT_S,
        "health_check_interval": runtime_settings.REDIS_HEALTH_CHECK_INTERVAL_S,
        "max_connections": runtime_settings.REDIS_MAX_CONNECTIONS,
        "decode_responses": runtime_settings.REDIS_DECODE_RESPONSES,
    }
    if include_ssl:
        kwargs["ssl"] = runtime_settings.REDIS_SSL
    if runtime_settings.REDIS_USERNAME:
        kwargs["username"] = runtime_settings.REDIS_USERNAME
    if runtime_settings.REDIS_PASSWORD:
        kwargs["password"] = runtime_settings.REDIS_PASSWORD
    if include_ssl and runtime_settings.REDIS_SSL_CERT_REQS:
        kwargs["ssl_cert_reqs"] = runtime_settings.REDIS_SSL_CERT_REQS
    return kwargs


def _normalize_standalone_url(runtime_settings: Settings) -> tuple[str, bool]:
    """Return standalone URL and whether SSL kwargs should be passed.

    redis-py chooses connection classes based on URL scheme. For standalone
    clients, passing `ssl=` with a `redis://` URL can fail because the selected
    non-SSL connection class does not accept SSL kwargs.
    """
    raw_url = runtime_settings.REDIS_URL.strip()
    parsed = urlsplit(raw_url)
    scheme = parsed.scheme.lower()

    if runtime_settings.REDIS_SSL and scheme == "redis":
        ssl_url = urlunsplit(
            ("rediss", parsed.netloc, parsed.path, parsed.query, parsed.fragment)
        )
        return ssl_url, True

    if scheme == "rediss":
        return raw_url, True

    return raw_url, False


def _build_standalone_client(runtime_settings: Settings) -> redis.Redis:
    """Create an async standalone Redis client using a connection pool.

    Args:
        runtime_settings: Active settings object.

    Returns:
        redis.Redis: Async standalone Redis client instance.

    """
    redis_url, include_ssl_kwargs = _normalize_standalone_url(runtime_settings)
    pool = redis.ConnectionPool.from_url(
        redis_url,
        db=runtime_settings.REDIS_DB,
        **_common_connection_kwargs(
            runtime_settings,
            include_ssl=include_ssl_kwargs,
        ),
    )
    return redis.Redis(connection_pool=pool)


def _parse_cluster_nodes(nodes: str) -> list[ClusterNode]:
    """Parse a startup-node string into cluster node objects.

    Args:
        nodes: Comma-separated `host:port` entries.

    Returns:
        list[ClusterNode]: Parsed cluster startup nodes.

    Raises:
        ValueError: If entries are missing or malformed.

    """
    parsed: list[ClusterNode] = []
    for entry in nodes.split(","):
        raw = entry.strip()
        if not raw:
            continue
        if ":" not in raw:
            raise ValueError("Each cluster node must be in host:port format")
        host, port_str = raw.rsplit(":", 1)
        parsed.append(ClusterNode(host.strip(), int(port_str.strip())))

    if not parsed:
        raise ValueError("REDIS_CLUSTER_NODES must define at least one node")
    return parsed


def _build_cluster_client(runtime_settings: Settings) -> RedisCluster:
    """Create an async RedisCluster client from settings.

    Args:
        runtime_settings: Active settings object.

    Returns:
        RedisCluster: Async cluster Redis client instance.

    Raises:
        ValueError: If cluster nodes are not configured.

    """
    nodes = runtime_settings.REDIS_CLUSTER_NODES
    if not nodes:
        raise ValueError("REDIS_CLUSTER_NODES is required when REDIS_MODE=cluster")

    return RedisCluster(
        startup_nodes=_parse_cluster_nodes(nodes),
        decode_responses=runtime_settings.REDIS_DECODE_RESPONSES,
        socket_timeout=runtime_settings.REDIS_SOCKET_TIMEOUT_S,
        socket_connect_timeout=runtime_settings.REDIS_CONNECT_TIMEOUT_S,
        health_check_interval=runtime_settings.REDIS_HEALTH_CHECK_INTERVAL_S,
        max_connections=runtime_settings.REDIS_MAX_CONNECTIONS,
        username=runtime_settings.REDIS_USERNAME,
        password=runtime_settings.REDIS_PASSWORD,
        ssl=runtime_settings.REDIS_SSL,
        ssl_cert_reqs=runtime_settings.REDIS_SSL_CERT_REQS,
        read_from_replicas=runtime_settings.REDIS_CLUSTER_READ_FROM_REPLICAS,
    )

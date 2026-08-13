"""Public API for library_ai_redis_client."""

from library_ai_redis_client.cache import Cache, CacheSettings
from library_ai_redis_client.client import (
    RedisConfigurationError,
    RedisManager,
    RedisUnavailableError,
)
from library_ai_redis_client.codec import BytesCodec, Codec, CodecError, JsonCodec
from library_ai_redis_client.core.config import Settings as RedisSettings
from library_ai_redis_client.core.config import settings
from library_ai_redis_client.keys import KeyBuilder, KeyNamespace
from library_ai_redis_client.lock import (
    LockHandle,
    LockManager,
    LockSettings,
    RedisLockError,
)

__all__ = [
    "BytesCodec",
    "Cache",
    "CacheSettings",
    "Codec",
    "CodecError",
    "JsonCodec",
    "KeyBuilder",
    "KeyNamespace",
    "LockHandle",
    "LockManager",
    "LockSettings",
    "RedisLockError",
    "RedisManager",
    "RedisConfigurationError",
    "RedisUnavailableError",
    "RedisSettings",
    "settings",
]

"""Per-run source lookup result cache helpers."""

from __future__ import annotations

import asyncio
import json
from collections.abc import Awaitable, Callable, Mapping
from typing import Any


class SourceLookupCache:
    """Small async cache for source lookups within one workflow run."""

    def __init__(self) -> None:
        """Initialize empty value and lock stores."""
        self._values: dict[str, Any] = {}
        self._locks: dict[str, asyncio.Lock] = {}

    def __deepcopy__(self, memo: dict[int, Any]) -> SourceLookupCache:
        """Preserve cache identity when Haystack deep-copies component inputs."""
        memo[id(self)] = self
        return self

    async def get_or_create(
        self,
        key: str,
        loader: Callable[[], Awaitable[Any]],
    ) -> Any:
        """Return cached value for key, loading it once when missing."""
        if key in self._values:
            return self._values[key]

        lock = self._locks.setdefault(key, asyncio.Lock())
        async with lock:
            if key in self._values:
                return self._values[key]
            value = await loader()
            self._values[key] = value
            return value


def build_source_lookup_cache_key(
    *,
    source_type: str,
    connection_id: str,
    client_method: str,
    args: Mapping[str, Any],
    kwargs: Mapping[str, Any],
) -> str:
    """Build a deterministic cache key for a rendered source request."""
    return json.dumps(
        {
            "source_type": source_type,
            "connection_id": connection_id,
            "client_method": client_method,
            "args": _cacheable(args),
            "kwargs": _cacheable(kwargs),
        },
        sort_keys=True,
        separators=(",", ":"),
    )


def _cacheable(value: Any) -> Any:
    if hasattr(value, "model_dump"):
        return _cacheable(value.model_dump(mode="json", by_alias=True))
    if isinstance(value, Mapping):
        return {
            str(key): _cacheable(item)
            for key, item in sorted(value.items(), key=lambda pair: str(pair[0]))
        }
    if isinstance(value, list | tuple):
        return [_cacheable(item) for item in value]
    if isinstance(value, str | int | float | bool) or value is None:
        return value
    return str(value)

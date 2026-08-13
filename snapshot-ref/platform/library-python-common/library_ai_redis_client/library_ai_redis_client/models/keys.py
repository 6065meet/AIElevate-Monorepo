"""Key model objects for Redis key construction."""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from library_ai_redis_client.keys import KeyBuilder


@dataclass(frozen=True, slots=True)
class KeyNamespace:
    """Helper for building keys under one namespace.

    Attributes:
        builder: Parent key builder used for normalization and joining.
        namespace: Namespace segment for related keys.
        version: Optional version segment for schema evolution.

    """

    builder: KeyBuilder
    namespace: str
    version: str | int | None = None

    def key(self, *ids: str) -> str:
        """Build a full key under this namespace.

        Args:
            *ids: One or more identifier segments.

        Returns:
            str: Fully qualified key string.

        """
        parts: list[str] = [self.namespace]
        version = self.builder.normalize_version(self.version)
        if version is not None:
            parts.append(version)
        parts.extend(str(identifier) for identifier in ids)
        return self.builder.join(*parts)

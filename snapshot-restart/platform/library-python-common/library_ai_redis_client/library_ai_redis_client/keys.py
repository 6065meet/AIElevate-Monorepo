"""Utilities for standardized Redis key construction.

Recommended key shape: `app:env:namespace:vN:identifier`.
Avoid embedding raw PII in key segments.
"""

from library_ai_redis_client.models.keys import KeyNamespace


class KeyBuilder:
    """Build Redis keys with normalized separators and prefix.

    The builder strips extra separators and whitespace, rejects empty segments,
    and supports namespace/version helpers for consistent key patterns.
    """

    def __init__(self, prefix: str = "", separator: str = ":") -> None:
        """Initialize a key builder.

        Args:
            prefix: Optional key prefix, such as `claims:prod`.
            separator: Segment separator used in generated keys.

        Raises:
            ValueError: If `separator` is empty.

        """
        if not separator:
            raise ValueError("separator cannot be empty")
        self.separator = separator
        self.prefix = self._normalize_part(prefix) if prefix else ""

    def _normalize_part(self, part: str) -> str:
        """Normalize one key segment.

        Args:
            part: Raw segment value.

        Returns:
            str: Normalized segment with duplicate separators removed.

        Raises:
            ValueError: If the segment is empty after normalization.

        """
        normalized = str(part).strip()
        if not normalized:
            raise ValueError("Key part cannot be empty")
        normalized = normalized.strip(self.separator)
        if not normalized:
            raise ValueError("Key part cannot be empty")
        tokens = [token for token in normalized.split(self.separator) if token]
        if not tokens:
            raise ValueError("Key part cannot be empty")
        return self.separator.join(tokens)

    def normalize_version(self, version: str | int | None) -> str | None:
        """Normalize version to `vN` format when provided.

        Args:
            version: Optional version value.

        Returns:
            str | None: Normalized version segment or None.

        Raises:
            ValueError: If version is empty or invalid.

        """
        if version is None:
            return None
        if isinstance(version, int):
            if version <= 0:
                raise ValueError("version int must be > 0")
            return f"v{version}"

        raw = str(version).strip()
        if not raw:
            raise ValueError("version cannot be empty")

        lowered = raw.lower()
        if lowered.startswith("v"):
            suffix = lowered[1:]
            if not suffix:
                raise ValueError("version cannot be empty")
            return f"v{suffix}"
        return f"v{lowered}"

    def join(self, *parts: str) -> str:
        """Join normalized key parts.

        Args:
            *parts: Key segments to join.

        Returns:
            str: Fully joined key with optional prefix.

        Raises:
            ValueError: If any segment is empty after normalization.

        """
        normalized_parts = [self._normalize_part(part) for part in parts]
        if self.prefix:
            normalized_parts = [self.prefix, *normalized_parts]
        return self.separator.join(normalized_parts)

    def ns(self, namespace: str, version: str | int | None = None) -> KeyNamespace:
        """Create a namespace helper.

        Args:
            namespace: Namespace segment for related keys.
            version: Optional namespace version.

        Returns:
            KeyNamespace: Namespace-aware key helper.

        """
        return KeyNamespace(builder=self, namespace=namespace, version=version)

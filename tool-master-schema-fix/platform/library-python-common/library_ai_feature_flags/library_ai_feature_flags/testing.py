"""Test and local-development feature flag implementations."""

from __future__ import annotations

from typing import Any


class StubFeatureFlagService:
    """Deterministic feature flag service backed by an in-memory mapping.

    Drop-in replacement for :class:`~library_ai_feature_flags.FeatureFlagClient`
    in unit and integration tests.  All methods are ``async`` to match the
    production interface.

    Usage::

        stub = StubFeatureFlagService({"my-flag": True})
        assert await stub.is_enabled("my-flag") is True
    """

    def __init__(
        self,
        flags: dict[str, Any] | None = None,
        *,
        environment: str = "local",
    ) -> None:
        """Initialise the stub with optional flag values.

        Args:
            flags: Mapping of flag key → value returned by evaluations.
            environment: Stub environment name (informational only).
        """
        self._flags = dict(flags or {})
        self._environment = environment

    async def is_enabled(
        self,
        flag_key: str,
        default: bool = False,
        **context_attributes: Any,
    ) -> bool:
        """Return a boolean flag value or the provided default."""
        return bool(self._flags.get(flag_key, default))

    async def get_variation_detail(
        self,
        flag_key: str,
        default: Any = None,
        **context_attributes: Any,
    ) -> dict[str, Any]:
        """Return a service-like variation detail payload."""
        value = self._flags.get(flag_key, default)
        return {
            "value": value,
            "variation_index": None,
            "reason": {"kind": "STUB"},
        }

    @property
    def environment(self) -> str:
        """Return the configured stub environment name."""
        return self._environment

"""Registry for Haystack component descriptions."""

from __future__ import annotations

from typing import Final

_COMPONENT_DESCRIPTIONS: Final[dict[str, str]] = {}


def register_component(name: str, description: str) -> None:
    """Register a human-readable description for a component name."""
    if description:
        _COMPONENT_DESCRIPTIONS[name] = description


def get_description(name: str) -> str | None:
    """Return the registered description for a component name, if present."""
    return _COMPONENT_DESCRIPTIONS.get(name)

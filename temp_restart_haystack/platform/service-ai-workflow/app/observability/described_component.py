"""Haystack component decorator with description registration."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any, TypeVar, overload

from haystack import component as haystack_component

from app.observability.component_registry import register_component

_T = TypeVar("_T")


def _first_line(docstring: str | None) -> str:
    """Return the first non-empty line of a docstring (or empty string)."""
    if not docstring:
        return ""
    return docstring.strip().splitlines()[0].strip()


def _component_keys(cls: type[Any]) -> tuple[str, str]:
    """Return both fully-qualified and simple component keys for a class."""
    fq = f"{cls.__module__}.{cls.__qualname__}"
    simple = cls.__name__
    return fq, simple


@overload
def described_component(cls: type[_T]) -> type[_T]: ...


@overload
def described_component(
    *, description: str | None = None
) -> Callable[[type[_T]], type[_T]]: ...


def described_component(
    cls: type[_T] | None = None,
    *,
    description: str | None = None,
) -> Callable[[type[_T]], type[_T]] | type[_T]:
    """Decorate a Haystack component and register its description."""

    def wrap(target: type[_T]) -> type[_T]:
        decorated: type[_T] = haystack_component(target)

        doc = (
            description
            or _first_line(getattr(decorated, "__doc__", None))
            or _first_line(getattr(target, "__doc__", None))
        )

        fq, simple = _component_keys(decorated)
        register_component(fq, doc)
        register_component(simple, doc)  # optional fallback
        return decorated

    return wrap if cls is None else wrap(cls)


# Proxy common helpers so described_component mirrors haystack.component usage.
described_component.output_types = haystack_component.output_types


def __getattr__(name: str) -> Any:
    """Delegate unknown attributes to haystack.component."""
    return getattr(haystack_component, name)

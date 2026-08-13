"""Registry for Haystack pipelines."""

from collections.abc import Callable

from haystack import Pipeline

PipelineFactory = Callable[[], Pipeline]

_factories: dict[str, PipelineFactory] = {}

_cache: dict[str, Pipeline] = {}


def get_pipeline(name: str) -> Pipeline:
    """Get a Haystack pipeline by name, creating it if necessary."""
    if name not in _factories:
        raise KeyError(f"Unknown pipeline: {name}")
    if name not in _cache:
        _cache[name] = _factories[name]()
    return _cache[name]

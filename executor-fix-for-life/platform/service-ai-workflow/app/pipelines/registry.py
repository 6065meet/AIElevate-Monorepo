"""Registry for Haystack pipelines."""

from asyncio import Lock
from collections.abc import Callable

PipelineFactory = Callable[[], object]

_factories: dict[str, PipelineFactory] = {}
_cache: dict[str, object] = {}
_lock = Lock()


def register_pipeline(name: str, factory: PipelineFactory) -> None:
    """Register a pipeline factory function under a name."""
    if name in _factories:
        raise RuntimeError(f"Pipeline already registered: {name}")
    _factories[name] = factory


async def get_pipeline(name: str) -> object:
    """Get a pipeline by name, creating it if needed."""
    if name not in _factories:
        raise KeyError(f"Unknown pipeline: {name}")

    async with _lock:
        if name not in _cache:
            _cache[name] = _factories[name]()
        return _cache[name]

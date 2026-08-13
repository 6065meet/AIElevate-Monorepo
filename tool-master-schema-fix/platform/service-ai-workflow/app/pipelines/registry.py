"""Registry for Haystack pipelines."""

from asyncio import Lock, Semaphore
from collections.abc import Callable

from app.core.config import settings

PipelineFactory = Callable[[], object]

_factories: dict[str, PipelineFactory] = {}
_cache: dict[str, object] = {}
_lock = Lock()

# Global semaphore that caps the number of pipelines executing concurrently.
# With a single uvicorn worker, asyncio.Semaphore is process-local and
# correctly constrains all tasks sharing the same event loop.
# Excess invocations wait in the asyncio queue instead of running
# simultaneously and exhausting the pod's memory limit.
# Tune via the MAX_CONCURRENT_PIPELINES setting (default: 1).
PIPELINE_SEMAPHORE = Semaphore(settings.MAX_CONCURRENT_PIPELINES)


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

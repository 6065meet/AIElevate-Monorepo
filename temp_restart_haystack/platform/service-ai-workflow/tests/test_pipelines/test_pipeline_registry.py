"""Tests for pipeline registry."""

import pytest

import app.pipelines.registry as registry
from app.pipelines.registry import get_pipeline, register_pipeline


class FakePipeline:
    """Simple fake pipeline object."""

    pass


@pytest.mark.asyncio
class TestPipelineRegistry:
    """Test the pipeline registry module."""

    async def test_get_unknown_pipeline_raises_error(self):
        """Requesting an unknown pipeline raises KeyError."""
        with pytest.raises(KeyError, match="Unknown pipeline"):
            await get_pipeline("unknown_pipeline")

    def test_pipeline_factories_dict_exists(self):
        """Factories dictionary exists."""
        assert hasattr(registry, "_factories")
        assert isinstance(registry._factories, dict)

    def test_pipeline_cache_dict_exists(self):
        """Cache dictionary exists."""
        assert hasattr(registry, "_cache")
        assert isinstance(registry._cache, dict)

    async def test_register_and_get_pipeline(self):
        """Registered pipeline is created and returned."""
        registry._factories.clear()
        registry._cache.clear()

        def factory():
            return FakePipeline()

        register_pipeline("test_pipeline", factory)

        pipeline = await get_pipeline("test_pipeline")
        assert isinstance(pipeline, FakePipeline)

    async def test_duplicate_registration_raises(self):
        """Duplicate pipeline registration is rejected."""
        registry._factories.clear()
        registry._cache.clear()

        def factory():
            return FakePipeline()

        register_pipeline("dup_pipeline", factory)

        with pytest.raises(RuntimeError, match="Pipeline already registered"):
            register_pipeline("dup_pipeline", factory)

    async def test_pipeline_is_cached(self):
        """Pipeline factory is only called once."""
        registry._factories.clear()
        registry._cache.clear()

        created = []

        def factory():
            p = FakePipeline()
            created.append(p)
            return p

        register_pipeline("cached_pipeline", factory)

        p1 = await get_pipeline("cached_pipeline")
        p2 = await get_pipeline("cached_pipeline")

        assert p1 is p2
        assert len(created) == 1

    def test_pipeline_semaphore_is_exported(self):
        """PIPELINE_SEMAPHORE is exported from the registry with the correct type."""
        import asyncio

        assert hasattr(registry, "PIPELINE_SEMAPHORE")
        assert isinstance(registry.PIPELINE_SEMAPHORE, asyncio.Semaphore)

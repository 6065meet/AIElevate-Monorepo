"""Tests for pipeline registry."""

from unittest.mock import MagicMock

import pytest

from app.pipelines.registry import get_pipeline


class TestPipelineRegistry:
    """Test the pipeline registry module."""

    def test_get_unknown_pipeline_raises_error(self):
        """Test that requesting an unknown pipeline raises KeyError."""
        with pytest.raises(KeyError, match="Unknown pipeline"):
            get_pipeline("unknown_pipeline")

    def test_pipeline_factories_dict_exists(self):
        """Test that the factories dictionary exists."""
        from app.pipelines import registry

        assert hasattr(registry, "_factories")
        assert isinstance(registry._factories, dict)

    def test_pipeline_cache_dict_exists(self):
        """Test that the pipeline cache dictionary exists."""
        from app.pipelines import registry

        assert hasattr(registry, "_cache")
        assert isinstance(registry._cache, dict)

    def test_get_writeoff_ratio_pipeline_exists(self):
        """Test that write-off ratio pipeline factory exists."""
        from app.pipelines import registry

        # Just verify the factory is registered
        assert "write_off_ratio" in registry._factories
        assert callable(registry._factories["write_off_ratio"])

    def test_caching_behavior(self):
        """Test that pipelines are cached after first retrieval."""
        from app.pipelines import registry

        # Create a test pipeline factory
        test_pipeline = MagicMock()

        def test_pipeline_factory():
            """Factory for test pipeline."""
            return test_pipeline

        registry._factories["test_pipeline"] = test_pipeline_factory
        registry._cache.clear()

        # First call should create the pipeline
        pipeline1 = get_pipeline("test_pipeline")
        assert pipeline1 == test_pipeline

        # Second call should return the same cached instance
        pipeline2 = get_pipeline("test_pipeline")
        assert pipeline1 is pipeline2

        # Cleanup
        del registry._factories["test_pipeline"]
        registry._cache.clear()

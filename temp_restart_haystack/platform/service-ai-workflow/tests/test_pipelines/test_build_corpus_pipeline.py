"""Tests for BuildCorpusPipeline."""

import asyncio
from unittest.mock import AsyncMock, patch

from app.models.build_corpus import IndexingResult
from app.pipelines.build_corpus import BuildCorpusPipeline

# ── init / build ──────────────────────────────────────────────────────────────


class TestBuildCorpusPipelineInit:
    """Tests for BuildCorpusPipeline.__init__ and _build_pipeline."""

    def test_default_init(self):
        """Pipeline should initialise with sensible defaults."""
        pipeline = BuildCorpusPipeline()
        assert pipeline.pipeline is not None

    def test_pipeline_has_fetcher_component(self):
        """The Haystack pipeline should contain a 'fetcher' component."""
        pipeline = BuildCorpusPipeline()
        component = pipeline.pipeline.get_component("fetcher")
        assert component is not None

    def test_pipeline_has_augment_and_index_component(self):
        """The Haystack pipeline should contain an 'augment_and_index' component."""
        pipeline = BuildCorpusPipeline()
        component = pipeline.pipeline.get_component("augment_and_index")
        assert component is not None


# ── run ───────────────────────────────────────────────────────────────────────


class TestBuildCorpusPipelineRun:
    """Tests for BuildCorpusPipeline.run."""

    def test_run_returns_indexing_result_on_success(self):
        """Successful run should return the IndexingResult from augment_and_index.

        Validates that status, indexed_count, and failed_count are passed through.
        """
        pipeline = BuildCorpusPipeline()
        expected = IndexingResult(indexed_count=150, failed_count=0, status="SUCCESS")
        mock_results = {"augment_and_index": {"result": expected}}
        with patch.object(
            pipeline.pipeline, "run_async", new=AsyncMock(return_value=mock_results)
        ):
            result = asyncio.run(pipeline.run())
        assert result.status == "SUCCESS"
        assert result.indexed_count == 150
        assert result.failed_count == 0

    def test_run_returns_no_output_when_result_key_missing(self):
        """If augment_and_index result is absent, status should be NO_OUTPUT."""
        pipeline = BuildCorpusPipeline()
        with patch.object(
            pipeline.pipeline, "run_async", new=AsyncMock(return_value={})
        ):
            result = asyncio.run(pipeline.run())
        assert result.status == "NO_OUTPUT"

    def test_run_returns_no_output_when_inner_result_missing(self):
        """If the 'result' key is absent inside augment_and_index, return NO_OUTPUT."""
        pipeline = BuildCorpusPipeline()
        with patch.object(
            pipeline.pipeline,
            "run_async",
            new=AsyncMock(return_value={"augment_and_index": {}}),
        ):
            result = asyncio.run(pipeline.run())
        assert result.status == "NO_OUTPUT"

    def test_run_returns_error_on_exception(self):
        """Any exception during pipeline.run_async should produce ERROR status."""
        pipeline = BuildCorpusPipeline()
        with patch.object(
            pipeline.pipeline,
            "run_async",
            new=AsyncMock(side_effect=RuntimeError("Pipeline crashed")),
        ):
            result = asyncio.run(pipeline.run())
        assert result.status == "ERROR"


# ── factory ───────────────────────────────────────────────────────────────────


class TestBuildCorpusFactory:
    """Tests for the _build_corpus_factory registry function."""

    def test_factory_returns_pipeline_instance(self):
        """The factory function should return a BuildCorpusPipeline."""
        from app.pipelines.build_corpus import _build_corpus_factory

        pipeline = _build_corpus_factory()
        assert isinstance(pipeline, BuildCorpusPipeline)

    def test_factory_uses_default_params(self):
        """The factory pipeline should have a working pipeline graph."""
        from app.pipelines.build_corpus import _build_corpus_factory

        pipeline = _build_corpus_factory()
        assert pipeline.pipeline.get_component("fetcher") is not None
        assert pipeline.pipeline.get_component("augment_and_index") is not None

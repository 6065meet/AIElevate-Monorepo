"""Tests for BuildCorpusPipeline."""

import asyncio
from unittest.mock import AsyncMock, create_autospec, patch

import pytest
from library_ai_data_client.data_service_client import DataServiceClient

from app.models.build_corpus import IndexingResult, RawPlan
from app.pipelines.build_corpus import BuildCorpusPipeline

_METADATA_START = "app.pipelines.build_corpus.pipeline.write_corpus_build_start"
_METADATA_COMPLETE = "app.pipelines.build_corpus.pipeline.write_corpus_build_complete"
_METADATA_STALE = "app.pipelines.build_corpus.pipeline.resolve_stale_builds"


def _make_plans(ids: list[str]) -> list[RawPlan]:
    return [RawPlan(id=pid, name=f"Plan {pid}", payer_name="Acme") for pid in ids]


# ── init ──────────────────────────────────────────────────────────────────────


class TestBuildCorpusPipelineInit:
    """Tests for BuildCorpusPipeline.__init__."""

    def test_default_init(self):
        """Pipeline should initialise with fetcher and augmenter."""
        pipeline = BuildCorpusPipeline()
        assert pipeline.fetcher is not None
        assert pipeline.augmenter is not None


# ── run ───────────────────────────────────────────────────────────────────────


class TestBuildCorpusPipelineRun:
    """Tests for BuildCorpusPipeline.run."""

    @pytest.fixture(autouse=True)
    def _patch_data_client(self):
        """Prevent all tests in this class from making real ES/metadata calls."""
        mock_client = create_autospec(DataServiceClient, instance=True)
        mock_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
        with (
            patch(
                "app.pipelines.build_corpus.pipeline.DataServiceClient",
                return_value=mock_client,
            ),
            patch(_METADATA_STALE, new=AsyncMock()),
            patch(_METADATA_START, new=AsyncMock(return_value=None)),
            patch(_METADATA_COMPLETE, new=AsyncMock()),
        ):
            yield

    def test_run_returns_success_when_no_plans_from_policybot(self):
        """No plans returned from PolicyBot → SUCCESS with 0 indexed."""
        pipeline = BuildCorpusPipeline()
        with patch.object(
            pipeline.fetcher, "run_async", new=AsyncMock(return_value={"plans": []})
        ):
            result = asyncio.run(pipeline.run())
        assert result.status == "SUCCESS"
        assert result.indexed_count == 0

    def test_run_returns_success_when_corpus_is_up_to_date(self):
        """When all fetched plans already exist in corpus → SUCCESS, 0 indexed."""
        pipeline = BuildCorpusPipeline()
        plans = _make_plans(["p1", "p2"])
        with (
            patch.object(
                pipeline.fetcher,
                "run_async",
                new=AsyncMock(return_value={"plans": plans}),
            ),
            patch(
                "app.pipelines.build_corpus.pipeline.get_corpus_plan_ids",
                new=AsyncMock(return_value={"p1", "p2"}),
            ),
        ):
            result = asyncio.run(pipeline.run())
        assert result.status == "SUCCESS"
        assert result.indexed_count == 0

    def test_run_processes_only_new_plans(self):
        """Only plans not in corpus should be sent to augmenter."""
        pipeline = BuildCorpusPipeline()
        plans = _make_plans(["p1", "p2", "p3"])
        expected = IndexingResult(indexed_count=1, failed_count=0, status="SUCCESS")
        with (
            patch.object(
                pipeline.fetcher,
                "run_async",
                new=AsyncMock(return_value={"plans": plans}),
            ),
            patch(
                "app.pipelines.build_corpus.pipeline.get_corpus_plan_ids",
                new=AsyncMock(return_value={"p1", "p2"}),
            ),
            patch.object(
                pipeline.augmenter,
                "run_async",
                new=AsyncMock(return_value={"result": expected}),
            ) as mock_aug,
            patch(_METADATA_STALE, new=AsyncMock()),
            patch(_METADATA_START, new=AsyncMock(return_value="doc-1")),
            patch(_METADATA_COMPLETE, new=AsyncMock()),
        ):
            result = asyncio.run(pipeline.run())
        assert result.status == "SUCCESS"
        assert result.indexed_count == 1
        # Augmenter should receive only the new plan (p3)
        call_kwargs = mock_aug.call_args.kwargs
        assert len(call_kwargs["plans"]) == 1
        assert call_kwargs["plans"][0].id == "p3"

    def test_run_retries_previously_failed_plans(self):
        """Plans absent from corpus (incl. previously failed) are processed."""
        pipeline = BuildCorpusPipeline()
        # p1 is in corpus; p2 was never successfully indexed so not in corpus
        plans = _make_plans(["p1", "p2"])
        expected = IndexingResult(indexed_count=1, failed_count=0, status="SUCCESS")
        with (
            patch.object(
                pipeline.fetcher,
                "run_async",
                new=AsyncMock(return_value={"plans": plans}),
            ),
            patch(
                "app.pipelines.build_corpus.pipeline.get_corpus_plan_ids",
                new=AsyncMock(return_value={"p1"}),
            ),
            patch.object(
                pipeline.augmenter,
                "run_async",
                new=AsyncMock(return_value={"result": expected}),
            ) as mock_aug,
            patch(_METADATA_STALE, new=AsyncMock()),
            patch(_METADATA_START, new=AsyncMock(return_value="doc-2")),
            patch(_METADATA_COMPLETE, new=AsyncMock()),
        ):
            result = asyncio.run(pipeline.run())
        assert result.status == "SUCCESS"
        call_kwargs = mock_aug.call_args.kwargs
        assert len(call_kwargs["plans"]) == 1
        assert call_kwargs["plans"][0].id == "p2"

    def test_run_returns_error_on_exception(self):
        """Any exception during pipeline execution should produce ERROR status."""
        pipeline = BuildCorpusPipeline()
        with patch.object(
            pipeline.fetcher,
            "run_async",
            new=AsyncMock(side_effect=RuntimeError("MCP down")),
        ):
            result = asyncio.run(pipeline.run())
        assert result.status == "ERROR"

    def test_run_passes_fetch_limit_to_fetcher(self):
        """fetch_limit should be forwarded to the fetcher's run_async."""
        pipeline = BuildCorpusPipeline()
        plans = _make_plans(["p1"])
        expected = IndexingResult(indexed_count=1, failed_count=0, status="SUCCESS")
        mock_fetcher = AsyncMock(return_value={"plans": plans})
        with (
            patch.object(pipeline.fetcher, "run_async", new=mock_fetcher),
            patch(
                "app.pipelines.build_corpus.pipeline.get_corpus_plan_ids",
                new=AsyncMock(return_value=set()),
            ),
            patch.object(
                pipeline.augmenter,
                "run_async",
                new=AsyncMock(return_value={"result": expected}),
            ),
            patch(_METADATA_STALE, new=AsyncMock()),
            patch(_METADATA_START, new=AsyncMock(return_value="doc-3")),
            patch(_METADATA_COMPLETE, new=AsyncMock()),
        ):
            asyncio.run(pipeline.run(fetch_limit=50))
        mock_fetcher.assert_awaited_once_with(fetch_limit=50)

    def test_run_has_no_fetch_limit_by_default(self):
        """When no fetch_limit is given, fetcher is called with fetch_limit=None."""
        pipeline = BuildCorpusPipeline()
        mock_fetcher = AsyncMock(return_value={"plans": []})
        with patch.object(pipeline.fetcher, "run_async", new=mock_fetcher):
            asyncio.run(pipeline.run())
        mock_fetcher.assert_awaited_once_with(fetch_limit=None)

    def test_run_writes_metadata_when_plans_to_process(self):
        """Metadata start and complete writes should fire when there's a delta."""
        pipeline = BuildCorpusPipeline()
        plans = _make_plans(["p1", "p2"])
        expected = IndexingResult(indexed_count=2, failed_count=0, status="SUCCESS")
        mock_start = AsyncMock(return_value="doc-meta")
        mock_complete = AsyncMock()
        with (
            patch.object(
                pipeline.fetcher,
                "run_async",
                new=AsyncMock(return_value={"plans": plans}),
            ),
            patch(
                "app.pipelines.build_corpus.pipeline.get_corpus_plan_ids",
                new=AsyncMock(return_value=set()),
            ),
            patch.object(
                pipeline.augmenter,
                "run_async",
                new=AsyncMock(return_value={"result": expected}),
            ),
            patch(_METADATA_STALE, new=AsyncMock()),
            patch(_METADATA_START, new=mock_start),
            patch(_METADATA_COMPLETE, new=mock_complete),
        ):
            asyncio.run(pipeline.run())
        mock_start.assert_awaited_once()
        assert mock_start.call_args.kwargs["total_plans_to_process"] == 2
        mock_complete.assert_awaited_once()
        # Second positional arg to complete is the doc_id returned by start
        assert mock_complete.call_args.args[1] == "doc-meta"

    def test_run_writes_metadata_when_no_plans_from_policybot(self):
        """Metadata should be written with 0 plans when PolicyBot returns nothing."""
        pipeline = BuildCorpusPipeline()
        mock_start = AsyncMock(return_value="doc-noop")
        mock_complete = AsyncMock()
        with (
            patch.object(
                pipeline.fetcher,
                "run_async",
                new=AsyncMock(return_value={"plans": []}),
            ),
            patch(_METADATA_STALE, new=AsyncMock()),
            patch(_METADATA_START, new=mock_start),
            patch(_METADATA_COMPLETE, new=mock_complete),
        ):
            asyncio.run(pipeline.run())
        mock_start.assert_awaited_once()
        assert mock_start.call_args.kwargs["total_plans_to_process"] == 0
        mock_complete.assert_awaited_once()

    def test_run_writes_metadata_when_corpus_up_to_date(self):
        """Metadata should be written with 0 plans when corpus is already current."""
        pipeline = BuildCorpusPipeline()
        plans = _make_plans(["p1", "p2"])
        mock_start = AsyncMock(return_value="doc-noop")
        mock_complete = AsyncMock()
        with (
            patch.object(
                pipeline.fetcher,
                "run_async",
                new=AsyncMock(return_value={"plans": plans}),
            ),
            patch(
                "app.pipelines.build_corpus.pipeline.get_corpus_plan_ids",
                new=AsyncMock(return_value={"p1", "p2"}),
            ),
            patch(_METADATA_STALE, new=AsyncMock()),
            patch(_METADATA_START, new=mock_start),
            patch(_METADATA_COMPLETE, new=mock_complete),
        ):
            asyncio.run(pipeline.run())
        mock_start.assert_awaited_once()
        assert mock_start.call_args.kwargs["total_plans_to_process"] == 0
        mock_complete.assert_awaited_once()


# ── factory ───────────────────────────────────────────────────────────────────


class TestBuildCorpusFactory:
    """Tests for the _build_corpus_factory registry function."""

    def test_factory_returns_pipeline_instance(self):
        """The factory function should return a BuildCorpusPipeline."""
        from app.pipelines.build_corpus import _build_corpus_factory

        pipeline = _build_corpus_factory()
        assert isinstance(pipeline, BuildCorpusPipeline)

    def test_factory_has_fetcher_and_augmenter(self):
        """The factory pipeline should have fetcher and augmenter."""
        from app.pipelines.build_corpus import _build_corpus_factory

        pipeline = _build_corpus_factory()
        assert pipeline.fetcher is not None
        assert pipeline.augmenter is not None

"""Tests for PlanMappingPipeline."""

import asyncio
from unittest.mock import AsyncMock, patch

from app.models.plan_mapping import MappingResult
from app.pipelines.plan_mapping import PlanMappingPipeline

# ── init / build ──────────────────────────────────────────────────────────────


class TestPlanMappingPipelineInit:
    """Tests for PlanMappingPipeline.__init__ and _build_pipeline."""

    def test_init_creates_pipeline(self):
        """Constructor should produce a working PlanMappingPipeline instance."""
        pipeline = PlanMappingPipeline()
        assert pipeline is not None
        assert pipeline.pipeline is not None

    def test_pipeline_has_cache_component(self):
        """Haystack pipeline must contain the 'cache' reader component."""
        pipeline = PlanMappingPipeline()
        assert pipeline.pipeline.get_component("cache") is not None

    def test_pipeline_has_augmentor_component(self):
        """Haystack pipeline must contain the 'augmentor' component."""
        pipeline = PlanMappingPipeline()
        assert pipeline.pipeline.get_component("augmentor") is not None

    def test_pipeline_has_retriever_component(self):
        """Haystack pipeline must contain the 'retriever' component."""
        pipeline = PlanMappingPipeline()
        assert pipeline.pipeline.get_component("retriever") is not None

    def test_pipeline_has_evaluator_component(self):
        """Haystack pipeline must contain the 'evaluator' component."""
        pipeline = PlanMappingPipeline()
        assert pipeline.pipeline.get_component("evaluator") is not None

    def test_pipeline_has_cache_writer_component(self):
        """Haystack pipeline must contain the 'cache_writer' component."""
        pipeline = PlanMappingPipeline()
        assert pipeline.pipeline.get_component("cache_writer") is not None


# ── run ───────────────────────────────────────────────────────────────────────


class TestPlanMappingPipelineRun:
    """Tests for PlanMappingPipeline.run."""

    def test_run_returns_cache_hit(self):
        """When the cache produces a hit, it should be returned immediately."""
        pipeline = PlanMappingPipeline()
        cached = MappingResult(
            plan_id="p1",
            plan_name="Aetna Medicare PPO",
            score=1.0,
            status="SUCCESS",
            raw_plan_name="Aetna Medicare PPO",
            cached=True,
        )
        mock_results = {"cache": {"hit": cached}}
        with patch.object(
            pipeline.pipeline, "run_async", new=AsyncMock(return_value=mock_results)
        ):
            result = asyncio.run(pipeline.run(raw_plan_name="Aetna Medicare PPO"))
        assert result.plan_id == "p1"
        assert result.cached is True
        assert result.status == "SUCCESS"

    def test_run_returns_cache_writer_result(self):
        """When there is no cache hit, the cache_writer result should be returned."""
        pipeline = PlanMappingPipeline()
        eval_result = MappingResult(
            plan_id="p2",
            plan_name="Cigna HMO",
            score=1.5,
            status="SUCCESS",
            raw_plan_name="Cigna HMO",
        )
        mock_results = {
            "cache": {},
            "cache_writer": {"result": eval_result},
        }
        with patch.object(
            pipeline.pipeline, "run_async", new=AsyncMock(return_value=mock_results)
        ):
            result = asyncio.run(pipeline.run(raw_plan_name="Cigna HMO"))
        assert result.plan_id == "p2"
        assert result.status == "SUCCESS"

    def test_run_falls_back_to_evaluator_result(self):
        """When cache_writer has no result, the evaluator output should be returned."""
        pipeline = PlanMappingPipeline()
        eval_result = MappingResult(
            plan_id="p3", score=0.9, status="NEEDS_REVIEW", raw_plan_name="UHC PPO"
        )
        mock_results = {
            "evaluator": {"result": eval_result},
        }
        with patch.object(
            pipeline.pipeline, "run_async", new=AsyncMock(return_value=mock_results)
        ):
            result = asyncio.run(pipeline.run(raw_plan_name="UHC PPO"))
        assert result.status == "NEEDS_REVIEW"
        assert result.plan_id == "p3"

    def test_run_returns_no_match_when_all_results_empty(self):
        """When no component produces a result, NO_MATCH should be returned."""
        pipeline = PlanMappingPipeline()
        with patch.object(
            pipeline.pipeline, "run_async", new=AsyncMock(return_value={})
        ):
            result = asyncio.run(pipeline.run(raw_plan_name="Unknown Plan"))
        assert result.status == "NO_MATCH"
        assert result.score == 0.0
        assert result.raw_plan_name == "Unknown Plan"

    def test_run_returns_error_on_exception(self):
        """Any exception from pipeline.run_async should produce ERROR status."""
        pipeline = PlanMappingPipeline()
        with patch.object(
            pipeline.pipeline,
            "run_async",
            new=AsyncMock(side_effect=RuntimeError("Pipeline failed")),
        ):
            result = asyncio.run(pipeline.run(raw_plan_name="Plan X"))
        assert result.status == "ERROR"
        assert result.score == 0.0
        assert result.raw_plan_name == "Plan X"

    def test_run_passes_payer_number_id_in_data(self):
        """payer_number_id should be forwarded to all pipeline components."""
        pipeline = PlanMappingPipeline()
        eval_result = MappingResult(status="SUCCESS", score=1.0, plan_id="p4")
        mock_results = {"cache_writer": {"result": eval_result}}
        with patch.object(
            pipeline.pipeline, "run_async", new=AsyncMock(return_value=mock_results)
        ) as mock_run:
            asyncio.run(
                pipeline.run(
                    raw_plan_name="Plan Y",
                    payer_number_id="PN001",
                )
            )
        call_kwargs = mock_run.call_args[1]
        data = call_kwargs["data"]
        assert data["cache"]["payer_number_id"] == "PN001"

    def test_run_cache_hit_takes_priority_over_writer(self):
        """Cache hit should be returned even if cache_writer also has a result."""
        pipeline = PlanMappingPipeline()
        cached = MappingResult(
            plan_id="cached-id", status="SUCCESS", score=1.0, cached=True
        )
        writer_result = MappingResult(plan_id="writer-id", status="SUCCESS", score=0.9)
        mock_results = {
            "cache": {"hit": cached},
            "cache_writer": {"result": writer_result},
        }
        with patch.object(
            pipeline.pipeline, "run_async", new=AsyncMock(return_value=mock_results)
        ):
            result = asyncio.run(pipeline.run(raw_plan_name="Plan Z"))
        assert result.plan_id == "cached-id"


# ── factory ───────────────────────────────────────────────────────────────────


class TestPlanMappingFactory:
    """Tests for the _plan_mapping_factory registry function."""

    def test_factory_returns_pipeline_instance(self):
        """The factory function should return a PlanMappingPipeline."""
        from app.pipelines.plan_mapping import _plan_mapping_factory

        pipeline = _plan_mapping_factory()
        assert isinstance(pipeline, PlanMappingPipeline)

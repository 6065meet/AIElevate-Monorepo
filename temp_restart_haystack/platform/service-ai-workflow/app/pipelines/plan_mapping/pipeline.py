"""Plan mapping pipeline.

This pipeline maps raw plan names to canonical plan identifiers using cache
lookup, LLM query augmentation, hybrid retrieval, and result evaluation before
persisting successful mappings.
"""

from haystack import AsyncPipeline
from library_ai_logging.logging_config import setup_logging

from app.models.plan_mapping import MappingResult

from .gateways import CARRetrieverNode, MappingCacheReaderNode, MappingCacheWriterNode
from .processors import MappingEvaluatorNode, QueryAugmentorNode

logger = setup_logging()


class PlanMappingPipeline:
    """Haystack AsyncPipeline wrapper for plan-to-plan-ID mapping."""

    def __init__(self) -> None:
        """Initialize the pipeline and wire up the Haystack graph."""
        self.pipeline = AsyncPipeline()
        self._build_pipeline()

    def _build_pipeline(self) -> None:
        self.pipeline.add_component("cache", MappingCacheReaderNode())
        self.pipeline.add_component("augmentor", QueryAugmentorNode())
        self.pipeline.add_component("retriever", CARRetrieverNode())
        self.pipeline.add_component("evaluator", MappingEvaluatorNode(threshold=1.0))
        self.pipeline.add_component("cache_writer", MappingCacheWriterNode())

        self.pipeline.connect("cache.miss", "augmentor.raw_plan_name")
        self.pipeline.connect("cache.miss", "retriever.raw_plan_name")
        self.pipeline.connect("cache.miss", "evaluator.raw_plan_name")
        self.pipeline.connect("augmentor.augmented_query", "retriever.augmented_query")
        self.pipeline.connect("retriever.documents", "evaluator.documents")
        self.pipeline.connect("evaluator.result", "cache_writer.result")

    async def run(
        self,
        raw_plan_name: str,
        payer_number_id: str | None = None,
    ) -> MappingResult:
        """Execute the plan-mapping pipeline for a single plan name."""
        try:
            results = await self.pipeline.run_async(
                data={
                    "cache": {
                        "raw_plan_name": raw_plan_name,
                        "payer_number_id": payer_number_id,
                    },
                    "augmentor": {
                        "payer_number_id": payer_number_id,
                    },
                    "retriever": {
                        "payer_number_id": payer_number_id,
                    },
                    "evaluator": {
                        "payer_number_id": payer_number_id,
                    },
                },
                include_outputs_from={"cache", "cache_writer"},
            )

            if "cache" in results and "hit" in results["cache"]:
                return results["cache"]["hit"]
            if "cache_writer" in results and "result" in results["cache_writer"]:
                return results["cache_writer"]["result"]
            if "evaluator" in results and "result" in results["evaluator"]:
                return results["evaluator"]["result"]

            return MappingResult(
                status="NO_MATCH",
                score=0.0,
                raw_plan_name=raw_plan_name,
            )

        except Exception as exc:
            logger.error(f"Plan mapping pipeline failed for '{raw_plan_name}': {exc}")
            return MappingResult(
                status="ERROR",
                score=0.0,
                raw_plan_name=raw_plan_name,
            )

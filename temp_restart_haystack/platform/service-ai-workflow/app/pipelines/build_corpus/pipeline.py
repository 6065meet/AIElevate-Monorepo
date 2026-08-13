"""Build corpus pipeline – fetches, augments, and indexes plan data.

This pipeline automates the construction of a semantically enriched
insurance plan corpus.  It:

1. **Fetches** raw plan records from PolicyBot via MCP.
2. **Augments and Indexes** plans in configurable batches: LLM augmentation
   calls run concurrently within each batch, and the batch is immediately
   committed to Elasticsearch before moving to the next — keeping peak
   memory at O(batch_size) rather than O(N total plans).

Architecture
============

Stage 1 – Data Acquisition  (PlanFetcherNode)
    Retrieves raw plans from the PolicyBot MCP tool.

Stage 2 – Augment and Index  (AugmentAndIndexNode)
    Enriches each plan with LLM-generated semantic metadata and
    bulk-indexes the batch into ``plan_corpus``
    immediately — no intermediate accumulation of all results.
"""

from typing import Any

from haystack import AsyncPipeline
from library_ai_logging.logging_config import setup_logging

from app.models.build_corpus import IndexingResult
from app.pipelines.build_corpus.gateways import AugmentAndIndexNode
from app.pipelines.build_corpus.processors.plan_fetcher import PlanFetcherNode
from app.pipelines.registry import register_pipeline

logger = setup_logging()


class BuildCorpusPipeline:
    """AsyncPipeline wrapper for building the plan corpus."""

    def __init__(self) -> None:
        """Initialize BuildCorpusPipeline and wire up the Haystack graph."""
        self.pipeline = AsyncPipeline()
        self._build_pipeline()

    def _build_pipeline(self) -> None:
        """Wire up the Haystack components."""
        # ── Components ────────────────────────────────────────────────────
        self.pipeline.add_component("fetcher", PlanFetcherNode())
        self.pipeline.add_component(
            "augment_and_index",
            AugmentAndIndexNode(),
        )

        # ── Connections ───────────────────────────────────────────────────
        self.pipeline.connect("fetcher.plans", "augment_and_index.plans")

    async def run(self, fetch_limit: int | None = None) -> IndexingResult:
        """Execute the build corpus pipeline.

        Args:
            fetch_limit: Maximum number of plans to fetch from PolicyBot.
                Fetches all available plans if ``None``.

        Returns:
            An :class:`IndexingResult` with indexed/failed counts and status.

        """
        logger.info("Starting BuildCorpusPipeline...", fetch_limit=fetch_limit)
        fetcher_inputs: dict[str, Any] = {}
        if fetch_limit is not None:
            fetcher_inputs["fetch_limit"] = fetch_limit
        try:
            results: dict[str, Any] = await self.pipeline.run_async(
                data={"fetcher": fetcher_inputs} if fetcher_inputs else {},
                include_outputs_from={"augment_and_index"},
            )

            if (
                "augment_and_index" in results
                and "result" in results["augment_and_index"]
            ):
                return results["augment_and_index"]["result"]

            return IndexingResult(status="NO_OUTPUT")

        except Exception as exc:
            logger.error(f"BuildCorpusPipeline failed: {exc}")
            return IndexingResult(status="ERROR")


# ── Registry ─────────────────────────────────────────────────────────────────


def _build_corpus_factory() -> BuildCorpusPipeline:
    return BuildCorpusPipeline()


register_pipeline("build_corpus", _build_corpus_factory)

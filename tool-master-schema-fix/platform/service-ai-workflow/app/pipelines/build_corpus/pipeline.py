"""Build corpus pipeline – fetches, augments, and indexes plan data.

This pipeline automates the construction of a semantically enriched
insurance plan corpus using **incremental builds**:

1. **Fetches** all raw plan records from PolicyBot via MCP.
2. **Diffs** against the existing corpus (``plan_corpus`` index) to
   identify new plans (missing from corpus = new or previously failed).
3. **Augments and Indexes** only the delta in configurable batches.
"""

from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions import ExecutionStepStatus
from library_ai_logging.logging_config import setup_logging

from app.models.build_corpus import IndexingResult
from app.observability.haystack_tracer import HaystackExecutionTracer
from app.pipelines.build_corpus.corpus_metadata import (
    get_corpus_plan_ids,
    resolve_stale_builds,
    write_corpus_build_complete,
    write_corpus_build_start,
)
from app.pipelines.build_corpus.gateways import AugmentAndIndexNode
from app.pipelines.build_corpus.processors.plan_fetcher import PlanFetcherNode
from app.pipelines.registry import register_pipeline
from app.runtime.execution_recording import create_execution_recorder

logger = setup_logging()


class BuildCorpusPipeline:
    """Incremental plan corpus builder.

    Orchestrates :class:`PlanFetcherNode` and :class:`AugmentAndIndexNode`
    directly — only plans absent from the corpus are sent through
    augmentation and indexing (covers both new plans and previous failures,
    since failed plans are never written to the corpus).
    """

    def __init__(self) -> None:
        """Initialise fetcher and augmenter components."""
        self.fetcher = PlanFetcherNode()
        self.augmenter = AugmentAndIndexNode()

    async def run(self, fetch_limit: int | None = None) -> IndexingResult:
        """Execute the incremental build corpus pipeline.

        Args:
            fetch_limit: Maximum number of plans to fetch from PolicyBot.
                Fetches all available plans if ``None``.

        Returns:
            An :class:`IndexingResult` with indexed/failed counts and status.

        """
        logger.info(
            "Starting BuildCorpusPipeline (incremental)...", fetch_limit=fetch_limit
        )
        data_client = DataServiceClient()

        exec_ctx = HaystackExecutionTracer.get_context()
        recorder = (
            await create_execution_recorder(exec_ctx, data_client=data_client)
            if exec_ctx
            else None
        )

        async def _step(
            name: str,
            description: str,
            *,
            status: ExecutionStepStatus = ExecutionStepStatus.SUCCESS,
            error: dict | None = None,
        ) -> None:
            if not recorder:
                return
            try:
                await recorder.record_step(
                    step_uuid=str(uuid4()),
                    step_name=name,
                    status=status,
                    component_name="build_corpus",
                    component_description=description,
                    error=error,
                )
            except Exception:
                logger.warning("Failed to record execution step: %s", name)

        try:
            # ── 1. Fetch all plans from PolicyBot ─────────────────
            fetch_result: dict[str, Any] = await self.fetcher.run_async(
                fetch_limit=fetch_limit
            )
            all_plans = fetch_result.get("plans", [])
            all_plans_by_id = {p.id: p for p in all_plans}
            policybot_ids = set(all_plans_by_id)

            if not all_plans:
                logger.info("No plans returned from PolicyBot")

            await _step("fetch_plans", f"Fetched {len(all_plans)} plans from PolicyBot")

            # ── 2. Determine which plans already exist in the corpus ──
            corpus_ids = await get_corpus_plan_ids(data_client)

            # ── 3. Clean up any lingering IN_PROGRESS metadata docs ───
            await resolve_stale_builds(data_client)

            # ── 4. Compute the delta (new + previously failed) ────────
            new_ids = policybot_ids - corpus_ids

            # ── 5. Record build start (always, for observability) ─────
            start_time = datetime.now(UTC)
            metadata_doc_id = await write_corpus_build_start(
                data_client, total_plans_to_process=len(new_ids)
            )

            if not new_ids:
                logger.info(
                    "No new plans to process — corpus is up to date",
                    total_policybot=len(policybot_ids),
                    total_corpus=len(corpus_ids),
                )
                result = IndexingResult(status="SUCCESS")
                await write_corpus_build_complete(
                    data_client, metadata_doc_id, result, start_time
                )
                await _step(
                    "corpus_up_to_date",
                    f"Corpus is current — {len(corpus_ids)} plans, 0 new",
                )
                return result

            plans_to_process = [all_plans_by_id[pid] for pid in new_ids]
            logger.info(
                "Corpus build delta computed",
                new_plans=len(new_ids),
                total_to_process=len(plans_to_process),
            )
            await _step(
                "compute_delta",
                f"Delta computed — {len(new_ids)} new plans to index",
            )

            # ── 6. Augment and index the delta ────────────────────────
            augment_result: dict[str, Any] = await self.augmenter.run_async(
                plans=plans_to_process,
            )
            result = augment_result["result"]
            await write_corpus_build_complete(
                data_client, metadata_doc_id, result, start_time
            )
            await _step(
                "augment_and_index",
                f"Indexed {result.indexed_count} plans ({result.failed_count} failed)",
            )
            return result

        except Exception as exc:
            logger.error("BuildCorpusPipeline failed: %s", exc, exc_info=True)
            await _step(
                "pipeline_error",
                f"BuildCorpusPipeline failed: {exc}",
                status=ExecutionStepStatus.FAILED,
                error={"type": type(exc).__name__, "message": str(exc)},
            )
            return IndexingResult(status="ERROR")
        finally:
            await data_client.close()


# ── Registry ─────────────────────────────────────────────────────────────────


def _build_corpus_factory() -> BuildCorpusPipeline:
    return BuildCorpusPipeline()


register_pipeline("build_corpus", _build_corpus_factory)

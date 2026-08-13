"""Main denial claims remediation pipeline with concurrent processing."""

import asyncio
import contextlib
import ctypes
import ctypes.util
import gc
import inspect
import platform
import time
from typing import Any
from uuid import uuid4

from haystack import AsyncPipeline
from library_ai_executions import (
    ExecutionRecorder,
    ExecutionStatus,
    ExecutionStepStatus,
)
from library_ai_logging.logging_config import setup_logging

from app.components.gateways.claim_processing import (
    ClaimProcessingElasticFilterNode,
    ClaimProcessingElasticPusherNode,
    ClaimProcessingElasticRetrieverNode,
)
from app.components.gateways.denied_claims import DeniedClaimsRetrieverNode
from app.components.processors.denied_claims_remediation import (
    unified_claim_processor,
)
from app.models.denied_claims import DeniedClaim, StoredClaim
from app.observability import described_component as component
from app.observability.haystack_tracer import HaystackExecutionTracer
from app.pipelines.registry import register_pipeline

logger = setup_logging()

# ---------------------------------------------------------------------------
# Native memory release helper
# ---------------------------------------------------------------------------
# Python's ``gc.collect()`` frees unreachable objects, but the C-level memory
# allocator (glibc on Linux) holds on to the underlying pages so it can reuse
# them later.  ``malloc_trim(0)`` asks glibc to return **all** unused heap
# pages to the operating system, which is what ``kubectl top pod`` measures.
# Without this call, RSS grows monotonically even though Python itself has
# freed the objects — this is the primary cause of the observed OOM restarts.

_libc = None
if platform.system() == "Linux":
    _libc_name = ctypes.util.find_library("c")
    if _libc_name:
        try:
            _libc = ctypes.CDLL(_libc_name, use_errno=True)
        except OSError:
            _libc = None


def _release_native_memory() -> None:
    """Run a full GC cycle **and** return freed pages to the OS (Linux).

    On non-Linux systems this still calls ``gc.collect()``, which is
    sufficient for freeing reference-cycle garbage — the OS typically
    reclaims pages more aggressively on macOS/Windows anyway.
    """
    gc.collect()
    if _libc is not None:
        with contextlib.suppress(Exception):
            _libc.malloc_trim(0)


async def _maybe_await(result: Any) -> Any:
    if inspect.isawaitable(result):
        return await result
    return result


@component
class ClaimsPresenceGate:
    """Determine if any claims were retrieved."""

    @component.output_types(
        has_claims=bool,
        claim_count=int,
    )
    def run(self, claims: list[DeniedClaim]) -> dict[str, Any]:
        """Sync wrapper that enforces async execution."""
        raise NotImplementedError(
            "ClaimsPresenceGate only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(
        has_claims=bool,
        claim_count=int,
    )
    async def run_async(self, claims: list[DeniedClaim]) -> dict[str, Any]:
        """Return counts and presence flags for retrieved claims.

        The claims list itself is intentionally not re-emitted — the fan-out
        connection from denied_claims_retriever supplies it directly to
        existing_claims_filter, so Haystack can free the DeniedClaim buffer
        as soon as both downstream consumers have received their inputs.
        """
        claim_count = len(claims)
        has_claims = claim_count > 0
        logger.info(f"Retrieved {claim_count} claims")
        return {
            "has_claims": has_claims,
            "claim_count": claim_count,
        }


@component
class DeniedClaimsRetrieverAdapter:
    """Adapter to ensure DeniedClaimsRetrieverNode runs async in Haystack."""

    def __init__(self, retriever: DeniedClaimsRetrieverNode | None = None) -> None:
        """Initialize with an optional retriever override."""
        self.retriever = retriever or DeniedClaimsRetrieverNode()

    @component.output_types(claims=list[DeniedClaim])
    def run(
        self,
        connection_id: str,
        org_id: str,
        run_by_timestamp: str | None = None,
    ) -> dict[str, Any]:
        """Sync wrapper that enforces async execution."""
        raise NotImplementedError(
            "DeniedClaimsRetrieverAdapter only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(claims=list[DeniedClaim])
    async def run_async(
        self,
        connection_id: str,
        org_id: str,
        run_by_timestamp: str | None = None,
    ) -> dict[str, Any]:
        """Fetch denied claims using async or sync retriever."""
        if hasattr(self.retriever, "run_async"):
            result = self.retriever.run_async(
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
            )
        else:
            result = self.retriever.run(
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
            )
        return await _maybe_await(result)


@component
class ExistingClaimsFilterWithFallback:
    """Filter existing claims with fallback to full list on error."""

    def __init__(
        self, filter_node: ClaimProcessingElasticFilterNode | None = None
    ) -> None:
        """Initialize with an optional filter override."""
        self.filter_node = filter_node or ClaimProcessingElasticFilterNode()

    @component.output_types(filtered_claims=list[DeniedClaim])
    def run(self, claims: list[DeniedClaim], org_id: str) -> dict[str, Any]:
        """Sync wrapper that enforces async execution."""
        raise NotImplementedError(
            "ExistingClaimsFilterWithFallback only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(filtered_claims=list[DeniedClaim])
    async def run_async(self, claims: list[DeniedClaim], org_id: str) -> dict[str, Any]:
        """Filter claims or return all on failure."""
        logger.info("Step 2: Filtering existing claims...")
        try:
            if hasattr(self.filter_node, "run_async"):
                result = self.filter_node.run_async(claims=claims, org_id=org_id)
            else:
                result = self.filter_node.run(claims=claims, org_id=org_id)
            result = await _maybe_await(result)
            filtered_claims = result.get("filtered_claims", [])
            logger.info(
                "After filtering: %s new claims, %s duplicates",
                len(filtered_claims),
                len(claims) - len(filtered_claims),
            )
            return {"filtered_claims": filtered_claims}
        except Exception as filter_error:
            logger.warning(f"Filter error, using all claims: {filter_error}")
            return {"filtered_claims": claims}


@component
class ElasticsearchIndexingWait:
    """Wait for Elasticsearch indexing after storing claims."""

    @component.output_types(stored_claims=list[StoredClaim])
    def run(self, stored_claims: list[StoredClaim]) -> dict[str, Any]:
        """Sync wrapper that enforces async execution."""
        raise NotImplementedError(
            "ElasticsearchIndexingWait only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(stored_claims=list[StoredClaim])
    async def run_async(self, stored_claims: list[StoredClaim]) -> dict[str, Any]:
        """Delay when stored claims exist to allow indexing."""
        if stored_claims:
            logger.info("Waiting for Elasticsearch indexing...")
            await asyncio.sleep(3)
        else:
            logger.info("No new claims to store")
        return {"stored_claims": stored_claims}


@component
class ClaimProcessingElasticPusherAdapter:
    """Adapter to ensure ClaimProcessingElasticPusherNode runs async in Haystack."""

    def __init__(self, storer: ClaimProcessingElasticPusherNode | None = None) -> None:
        """Initialize with an optional storer override."""
        self.storer = storer or ClaimProcessingElasticPusherNode()

    @component.output_types(stored_claims=list[StoredClaim])
    def run(self, claims: list[DeniedClaim]) -> dict[str, Any]:
        """Sync wrapper that enforces async execution."""
        raise NotImplementedError(
            "ClaimProcessingElasticPusherAdapter only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(stored_claims=list[StoredClaim])
    async def run_async(self, claims: list[DeniedClaim]) -> dict[str, Any]:
        """Store claims using async or sync storer."""
        if hasattr(self.storer, "run_async"):
            result = self.storer.run_async(claims=claims)
        else:
            result = self.storer.run(claims=claims)
        return await _maybe_await(result)


@component
class UnprocessedClaimsCollector:
    """Collect all unprocessed claims with pagination."""

    def __init__(
        self,
        retriever: ClaimProcessingElasticRetrieverNode | None = None,
    ) -> None:
        """Initialize with an optional retriever override."""
        self.retriever = retriever or ClaimProcessingElasticRetrieverNode()

    @component.output_types(
        claims=list[StoredClaim],
        total_count=int,
        skipped=bool,
    )
    def run(
        self,
        org_id: str,
        batch_size: int = 100,
        should_process: bool = True,
        trigger: list[StoredClaim] | None = None,
    ) -> dict[str, Any]:
        """Sync wrapper that enforces async execution."""
        raise NotImplementedError(
            "UnprocessedClaimsCollector only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(
        claims=list[StoredClaim],
        total_count=int,
        skipped=bool,
    )
    async def run_async(
        self,
        org_id: str,
        batch_size: int = 100,
        should_process: bool = True,
        trigger: list[StoredClaim] | None = None,
    ) -> dict[str, Any]:
        """Fetch all unprocessed claims using pagination."""
        if not should_process:
            logger.info("No claims found to process; skipping unprocessed retrieval")
            return {"claims": [], "total_count": 0, "skipped": True}

        logger.info("Step 4: Retrieving unprocessed claims with pagination...")
        all_claims: list[StoredClaim] = []
        offset = 0
        page_number = 1
        total_count = 0

        while True:
            logger.info(
                "Fetching page %s (offset=%s, batch_size=%s)...",
                page_number,
                offset,
                batch_size,
            )
            if hasattr(self.retriever, "run_async"):
                result = self.retriever.run_async(
                    org_id=org_id,
                    batch_size=batch_size,
                    offset=offset,
                )
            else:
                result = self.retriever.run(
                    org_id=org_id,
                    batch_size=batch_size,
                    offset=offset,
                )
            unprocessed_result = await _maybe_await(result)

            page_claims = unprocessed_result.get("claims", [])
            has_more = unprocessed_result.get("has_more", False)
            total_count = unprocessed_result.get("total_count", 0)

            logger.info(
                "Page %s: Retrieved %s claims, total_count=%s, has_more=%s",
                page_number,
                len(page_claims),
                total_count,
                has_more,
            )

            if not page_claims:
                break

            all_claims.extend(page_claims)

            if not has_more:
                break

            offset += batch_size
            page_number += 1

        return {
            "claims": all_claims,
            "total_count": total_count,
            "skipped": False,
        }


@component
class ClaimsProcessor:
    """Process claims concurrently with UnifiedClaimProcessor."""

    @component.output_types(
        results=list[dict],
        processed_claims=int,
        successful_claims=int,
        failed_claims=int,
    )
    def run(
        self,
        claims: list[StoredClaim],
        connection_id: str,
        is_notes: str = "false",
        max_concurrent: int = 1,
    ) -> dict[str, Any]:
        """Sync wrapper that enforces async execution."""
        raise NotImplementedError(
            "ClaimsProcessor only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(
        results=list[dict],
        processed_claims=int,
        successful_claims=int,
        failed_claims=int,
    )
    async def run_async(
        self,
        claims: list[StoredClaim],
        connection_id: str,
        is_notes: str = "false",
        max_concurrent: int = 1,
    ) -> dict[str, Any]:
        """Process claims concurrently and aggregate results."""
        if not claims:
            logger.info("No unprocessed claims found")
            return {
                "results": [],
                "processed_claims": 0,
                "successful_claims": 0,
                "failed_claims": 0,
            }

        logger.info(
            "Step 5: Processing %s claims with max_concurrent=%s...",
            len(claims),
            max_concurrent,
        )

        semaphore = asyncio.Semaphore(max_concurrent)

        # UnifiedClaimProcessor is safe to reuse across claims — its only
        # instance state (self.pipeline) is a reference to the shared
        # per-process registry-cached pipeline.  All per-claim state is
        # passed as arguments and returned as results, so there is no
        # cross-claim contamination.  Creating it once avoids N short-lived
        # allocations.
        processor = unified_claim_processor.UnifiedClaimProcessor()

        async def process_single_claim_with_semaphore(claim: StoredClaim) -> dict:
            async with semaphore:
                try:
                    return await processor.run_async(
                        claim=claim,
                        connection_id=connection_id,
                        is_notes=is_notes,
                    )
                except Exception as e:
                    claim_id = getattr(claim, "claim_id", "unknown")
                    logger.error(
                        f"Error processing claim {claim_id}: {str(e)}",
                        exc_info=True,
                    )
                    return {
                        "claim_id": claim_id,
                        "status": "failed",
                        "error": str(e),
                        "master_schema_success": False,
                        "single_claim_success": False,
                    }

        # Process in bounded chunks instead of submitting all N tasks at once.
        # Each chunk creates at most chunk_size coroutines simultaneously —
        # capping pending-coroutine memory from O(N) to O(chunk_size).
        # Combined with claim_processing_retriever being excluded from
        # include_outputs_from, Haystack frees its StoredClaim buffer once
        # claims_processor starts; rebinding `claims` each iteration then
        # allows the processed head of the list to be GC'd progressively.
        chunk_size = max(max_concurrent * 10, 30)
        total_claims = len(claims)
        logger.info(
            "Processing %s claims in chunks of %s (max_concurrent=%s)...",
            total_claims,
            chunk_size,
            max_concurrent,
        )

        processed_claims = 0
        successful_claims = 0
        failed_claims = 0
        results: list[dict] = []

        while claims:
            chunk = claims[:chunk_size]
            claims = claims[chunk_size:]  # rebind; processed head eligible for GC

            chunk_results = await asyncio.gather(
                *[process_single_claim_with_semaphore(c) for c in chunk]
            )

            for result in chunk_results:
                claim_id = result.get("claim_id")
                status = result.get("status", "unknown")
                error = result.get("error", "No error details")

                if status == "completed":
                    successful_claims += 1
                    logger.info(f"Claim {claim_id}: {status}")
                elif status == "partial":
                    successful_claims += 1
                    logger.warning(f"Claim {claim_id}: {status} - Error: {error}")
                else:
                    failed_claims += 1
                    logger.error(f"Claim {claim_id}: {status} - Error: {error}")

                processed_claims += 1
                results.append(result)

        return {
            "results": results,
            "processed_claims": processed_claims,
            "successful_claims": successful_claims,
            "failed_claims": failed_claims,
        }


class DeniedClaimsRemediationPipeline:
    """Haystack pipeline wrapper for denial claims remediation."""

    def __init__(self, *, enable_tracing: bool = False):
        """Initialize the pipeline.

        Args:
            enable_tracing: Whether to enable Haystack tracing for debugging

        """
        self.enable_tracing = enable_tracing

        if enable_tracing:
            self._setup_tracing()

        self.pipeline = AsyncPipeline()
        self._build_pipeline()

    def _setup_tracing(self) -> None:
        """Enable Haystack tracing for pipeline debugging."""
        import logging

        from haystack import tracing
        from haystack.tracing.logging_tracer import LoggingTracer

        logging.getLogger("haystack").setLevel(logging.DEBUG)
        tracing.tracer.is_content_tracing_enabled = True
        tracing.enable_tracing(LoggingTracer())

    def _build_pipeline(self) -> None:
        # Phase 1 only: retrieve denied claims → gate/filter → store in ES →
        # indexing wait.  Unprocessed-claim retrieval and concurrent processing
        # are handled in a paginated Python loop inside run() so that only one
        # ES page of StoredClaim objects (batch_size=100) lives in memory at a
        # time instead of loading every unprocessed claim upfront (O(N)).
        self.pipeline.add_component(
            "denied_claims_retriever",
            DeniedClaimsRetrieverAdapter(),
        )
        self.pipeline.add_component("claims_presence_gate", ClaimsPresenceGate())
        self.pipeline.add_component(
            "existing_claims_filter",
            ExistingClaimsFilterWithFallback(),
        )
        self.pipeline.add_component(
            "claim_processing",
            ClaimProcessingElasticPusherAdapter(),
        )
        self.pipeline.add_component(
            "indexing_delay",
            ElasticsearchIndexingWait(),
        )

        self.pipeline.connect(
            "denied_claims_retriever.claims",
            "claims_presence_gate.claims",
        )
        # Fan-out: feed claims to both the gate (for counting) and the filter
        # directly.  This lets Haystack free the DeniedClaim buffer as soon as
        # both consumers have received their inputs, rather than holding it for
        # the full multi-hour pipeline run via include_outputs_from.
        self.pipeline.connect(
            "denied_claims_retriever.claims",
            "existing_claims_filter.claims",
        )
        self.pipeline.connect(
            "existing_claims_filter.filtered_claims",
            "claim_processing.claims",
        )
        self.pipeline.connect(
            "claim_processing.stored_claims",
            "indexing_delay.stored_claims",
        )

    async def run(
        self,
        connection_id: str,
        org_id: str,
        run_by_timestamp: str | None = None,
        is_notes: str = "false",
        max_concurrent: int = 3,
        batch_size: int = 100,
    ) -> dict[str, Any]:
        """Run the complete denial claims remediation pipeline."""
        start_time = time.time()
        logger.info(f"STARTING PIPELINE: org_id={org_id}")
        context = HaystackExecutionTracer.get_context()
        execution_id = context.execution_id if context else None
        execution_recorder = ExecutionRecorder(context) if context else None
        phase2_checkpoint_count = 0
        phase2_base_nodes = 0

        if execution_id:
            try:
                from haystack import tracing

                tracer_instance = tracing.tracer.actual_tracer
                phase2_base_nodes = tracer_instance._step_counters.get(execution_id, 0)
            except Exception:
                phase2_base_nodes = 0

        async def _record_phase2_checkpoint(
            step_name: str,
            description: str,
            *,
            status: ExecutionStepStatus = ExecutionStepStatus.SUCCESS,
            error: dict[str, str] | None = None,
        ) -> None:
            nonlocal phase2_checkpoint_count
            if not execution_id or not execution_recorder:
                return

            try:
                phase2_checkpoint_count += 1
                step_uuid = f"phase2-{step_name}-{uuid4()}"
                await execution_recorder.record_step(
                    step_uuid=step_uuid,
                    step_name=step_name,
                    status=status,
                    error=error,
                    component_name="denied_claims_remediation_phase2",
                    component_description=description,
                )
                await execution_recorder.update_execution(
                    last_step_id=step_uuid,
                    last_step_name=step_name,
                    nodes_passed=phase2_base_nodes + phase2_checkpoint_count,
                    status=(
                        ExecutionStatus.RUNNING
                        if status is ExecutionStepStatus.SUCCESS
                        else ExecutionStatus.FAILED
                    ),
                    last_component_name="denied_claims_remediation_phase2",
                )
            except Exception as checkpoint_err:
                logger.warning(
                    "Failed recording phase2 execution checkpoint: %s",
                    checkpoint_err,
                    extra={"execution_id": execution_id, "step_name": step_name},
                )

        try:
            # ─── Phase 1: retrieve denied claims, filter, store in ES ─────────
            # The Haystack pipeline handles retrieval, deduplication, ES storage,
            # and the post-write indexing delay.  We only need has_claims here.
            result = await self.pipeline.run_async(
                data={
                    "denied_claims_retriever": {
                        "connection_id": connection_id,
                        "org_id": org_id,
                        "run_by_timestamp": run_by_timestamp,
                    },
                    "existing_claims_filter": {
                        "org_id": org_id,
                    },
                },
                include_outputs_from={"claims_presence_gate"},
            )

            gate_output = result.get("claims_presence_gate", {})
            has_claims = gate_output.get("has_claims", False)

            if not has_claims:
                logger.info("No claims found to process")
                return {
                    "status": "completed",
                    "message": "No claims found",
                    "execution_id": execution_id,
                    "execution_time_seconds": round(time.time() - start_time, 2),
                }

            # ─── Phase 2: paginated retrieval + concurrent processing ──────────
            # Fetch one ES page (batch_size StoredClaims) at a time so the peak
            # resident allocation is O(batch_size) instead of O(N_total).
            # _release_native_memory() after each page:
            #   1. gc.collect() — frees Pydantic reference-cycle garbage
            #   2. malloc_trim(0) — returns freed glibc heap pages to the OS
            # Without (2), RSS climbs monotonically even though Python has
            # freed the objects, because glibc caches the pages for reuse.
            retriever = ClaimProcessingElasticRetrieverNode()
            processor = unified_claim_processor.UnifiedClaimProcessor()
            semaphore = asyncio.Semaphore(max_concurrent)
            chunk_size = max(max_concurrent * 10, 30)

            processed_claims = 0
            successful_claims = 0
            failed_claims = 0
            await _record_phase2_checkpoint(
                "phase2_start",
                "Phase 2 started: paginated retrieval and concurrent processing",
            )

            async def _process_one(claim: StoredClaim) -> dict:
                async with semaphore:
                    try:
                        return await processor.run_async(
                            claim=claim,
                            connection_id=connection_id,
                            is_notes=is_notes,
                        )
                    except Exception as exc:
                        claim_id = getattr(claim, "claim_id", "unknown")
                        logger.error(
                            "Error processing claim %s: %s",
                            claim_id,
                            exc,
                            exc_info=True,
                        )
                        return {
                            "claim_id": claim_id,
                            "status": "failed",
                            "error": str(exc),
                            "master_schema_success": False,
                            "single_claim_success": False,
                        }

            offset = 0
            page_number = 1
            while True:
                logger.info(
                    "Fetching page %s (offset=%s, batch_size=%s)...",
                    page_number,
                    offset,
                    batch_size,
                )
                if hasattr(retriever, "run_async"):
                    page_result = retriever.run_async(
                        org_id=org_id,
                        batch_size=batch_size,
                        offset=offset,
                    )
                else:
                    page_result = retriever.run(
                        org_id=org_id,
                        batch_size=batch_size,
                        offset=offset,
                    )
                page_result = await _maybe_await(page_result)

                page_claims: list[StoredClaim] = page_result.get("claims", [])
                has_more: bool = page_result.get("has_more", False)
                total_count: int = page_result.get("total_count", 0)
                del page_result  # free ES response before processing

                logger.info(
                    "Page %s: %s claims, total=%s, has_more=%s",
                    page_number,
                    len(page_claims),
                    total_count,
                    has_more,
                )
                await _record_phase2_checkpoint(
                    f"phase2_page_{page_number}_fetched",
                    (
                        "Fetched page of unprocessed claims "
                        f"(page={page_number}, count={len(page_claims)}, "
                        f"has_more={has_more})"
                    ),
                )

                if not page_claims:
                    break

                # Process this page in bounded chunks; rebinding page_claims
                # each iteration lets the processed head become eligible for GC.
                page_chunk = 0
                while page_claims:
                    page_chunk += 1
                    chunk = page_claims[:chunk_size]
                    page_claims = page_claims[chunk_size:]
                    chunk_results = await asyncio.gather(
                        *[_process_one(c) for c in chunk]
                    )
                    for r in chunk_results:
                        claim_id = r.get("claim_id")
                        status = r.get("status", "unknown")
                        error = r.get("error", "No error details")

                        if status == "completed":
                            successful_claims += 1
                            logger.info("Claim %s: %s", claim_id, status)
                        elif status == "partial":
                            successful_claims += 1
                            logger.warning(
                                "Claim %s: %s - Error: %s", claim_id, status, error
                            )
                        else:
                            failed_claims += 1
                            logger.error(
                                "Claim %s: %s - Error: %s", claim_id, status, error
                            )

                        processed_claims += 1
                    await _record_phase2_checkpoint(
                        f"phase2_page_{page_number}_chunk_{page_chunk}_processed",
                        (
                            "Processed page chunk "
                            f"(page={page_number}, chunk={page_chunk}, "
                            f"size={len(chunk)})"
                        ),
                    )

                    del chunk, chunk_results  # drop before next iteration

                # Release page references and return freed native heap pages
                # to the OS.  Without malloc_trim the RSS never decreases even
                # though Python objects have been collected.
                del page_claims
                _release_native_memory()

                if not has_more:
                    break

                offset += batch_size
                page_number += 1

            if processed_claims == 0:
                logger.info("No unprocessed claims found")
                await _record_phase2_checkpoint(
                    "phase2_no_unprocessed_claims",
                    "Phase 2 completed with zero unprocessed claims",
                )
                return {
                    "status": "completed",
                    "message": "No unprocessed claims to process",
                    "execution_id": execution_id,
                    "execution_time_seconds": round(time.time() - start_time, 2),
                }

            total_time = round(time.time() - start_time, 2)
            logger.info(f"Pipeline completed in {total_time} seconds")
            logger.info(f"Total claims processed: {processed_claims}")
            logger.info(f"Successful claims: {successful_claims}")
            logger.info(f"Failed claims: {failed_claims}")
            await _record_phase2_checkpoint(
                "phase2_complete",
                (
                    "Phase 2 complete "
                    f"(processed={processed_claims}, success={successful_claims}, "
                    f"failed={failed_claims})"
                ),
            )

            return {
                "status": "completed",
                "message": "Pipeline completed",
                "execution_id": execution_id,
                "execution_time_seconds": total_time,
                "claims_processed": processed_claims,
                "successful_claims": successful_claims,
                "failed_claims": failed_claims,
            }

        except Exception as e:
            logger.error(f"PIPELINE FAILED: {e}", exc_info=True)
            await _record_phase2_checkpoint(
                "phase2_failed",
                "Phase 2 failed while processing claims",
                status=ExecutionStepStatus.FAILED,
                error={"type": type(e).__name__, "message": str(e)},
            )
            return {
                "status": "failed",
                "message": f"Pipeline failed: {str(e)}",
                "execution_id": execution_id,
                "execution_time_seconds": round(time.time() - start_time, 2),
            }


def _denied_claims_remediation_factory() -> "DeniedClaimsRemediationPipeline":
    return DeniedClaimsRemediationPipeline()


register_pipeline(
    "denied_claims_remediation",
    _denied_claims_remediation_factory,
)

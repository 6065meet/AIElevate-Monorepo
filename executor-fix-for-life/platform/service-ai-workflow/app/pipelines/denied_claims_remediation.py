"""Main denial claims remediation pipeline with concurrent processing."""

import asyncio
import inspect
import time
from typing import Any

from haystack import AsyncPipeline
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


async def _maybe_await(result: Any) -> Any:
    if inspect.isawaitable(result):
        return await result
    return result


@component
class ClaimsPresenceGate:
    """Determine if any claims were retrieved."""

    @component.output_types(
        claims=list[DeniedClaim],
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
        claims=list[DeniedClaim],
        has_claims=bool,
        claim_count=int,
    )
    async def run_async(self, claims: list[DeniedClaim]) -> dict[str, Any]:
        """Return counts and presence flags for retrieved claims."""
        claim_count = len(claims)
        has_claims = claim_count > 0
        logger.info(f"Retrieved {claim_count} claims")
        return {
            "claims": claims,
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

        async def process_single_claim_with_semaphore(claim: StoredClaim) -> dict:
            async with semaphore:
                # NOTE:
                # UnifiedClaimProcessor MUST be instantiated inside the semaphore.
                # It is NOT re-entrant and must not be shared across concurrent tasks.
                # This bounds memory usage to max_concurrent and prevents state leakage.
                processor = unified_claim_processor.UnifiedClaimProcessor()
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

        tasks = [process_single_claim_with_semaphore(claim) for claim in claims]

        logger.info("Submitting %s claims for concurrent processing...", len(tasks))
        claim_results = await asyncio.gather(*tasks)

        processed_claims = 0
        successful_claims = 0
        failed_claims = 0
        results: list[dict] = []

        for result in claim_results:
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
        self.pipeline.add_component(
            "claim_processing_retriever",
            UnprocessedClaimsCollector(),
        )
        self.pipeline.add_component("claims_processor", ClaimsProcessor())

        self.pipeline.connect(
            "denied_claims_retriever.claims",
            "claims_presence_gate.claims",
        )
        self.pipeline.connect(
            "claims_presence_gate.claims",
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
        self.pipeline.connect(
            "claims_presence_gate.has_claims",
            "claim_processing_retriever.should_process",
        )
        self.pipeline.connect(
            "indexing_delay.stored_claims",
            "claim_processing_retriever.trigger",
        )
        self.pipeline.connect(
            "claim_processing_retriever.claims",
            "claims_processor.claims",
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

        try:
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
                    "claim_processing_retriever": {
                        "org_id": org_id,
                        "batch_size": batch_size,
                    },
                    "claims_processor": {
                        "connection_id": connection_id,
                        "is_notes": is_notes,
                        "max_concurrent": max_concurrent,
                    },
                },
                # Ensure required intermediate outputs are returned for summary logic.
                include_outputs_from={
                    "claims_presence_gate",
                    "claim_processing_retriever",
                    "claims_processor",
                },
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

            unprocessed_output = result.get("claim_processing_retriever", {})
            unprocessed_claims = unprocessed_output.get("claims", [])

            if not unprocessed_claims:
                logger.info("No unprocessed claims found")
                return {
                    "status": "completed",
                    "message": "No unprocessed claims to process",
                    "execution_id": execution_id,
                    "execution_time_seconds": round(time.time() - start_time, 2),
                }

            processor_output = result.get("claims_processor", {})

            processed_claims = processor_output.get("processed_claims", 0)
            successful_claims = processor_output.get("successful_claims", 0)
            failed_claims = processor_output.get("failed_claims", 0)
            results = processor_output.get("results", [])

            total_time = round(time.time() - start_time, 2)
            logger.info(f"Pipeline completed in {total_time} seconds")
            logger.info(f"Total claims processed: {processed_claims}")
            logger.info(f"Successful claims: {successful_claims}")
            logger.info(f"Failed claims: {failed_claims}")

            return {
                "status": "completed",
                "message": "Pipeline completed",
                "execution_id": execution_id,
                "execution_time_seconds": total_time,
                "claims_processed": processed_claims,
                "successful_claims": successful_claims,
                "failed_claims": failed_claims,
                "results": results,
            }

        except Exception as e:
            logger.error(f"PIPELINE FAILED: {e}", exc_info=True)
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

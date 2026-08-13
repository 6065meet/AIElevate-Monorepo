"""Phase-2 paginated claim processing for denied claims remediation."""

from __future__ import annotations

import asyncio
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from library_ai_executions import ExecutionStepStatus
from library_ai_logging.logging_config import setup_logging

from app.components.gateways.claim_processing import ClaimProcessingElasticRetrieverNode
from app.execution import InterruptException, raise_if_interrupt_requested
from app.models.denied_claims import StoredClaim
from app.observability import described_component as component
from app.pipelines.denied_claims_remediation.checkpoints import (
    Phase2CheckpointRecorder,
)
from app.pipelines.denied_claims_remediation.helpers import (
    _maybe_await,
    unified_claim_processor,
)
from app.utils.memory import release_native_memory

logger = setup_logging()


@dataclass
class Phase2ProcessingResult:
    """Aggregate result for phase-2 paginated claim processing."""

    processed_claims: int
    successful_claims: int
    failed_claims: int


async def run_phase2(
    *,
    org_id: str,
    connection_id: str,
    is_notes: str,
    max_concurrent: int,
    batch_size: int,
    retriever: Any,
    processor_factory: Callable[[], Any],
    status_updater_factory: Callable[[], Any],
    checkpoint_recorder: Phase2CheckpointRecorder,
) -> Phase2ProcessingResult:
    """Run paginated backlog retrieval and concurrent claim processing."""
    processor = None
    status_updater = None
    semaphore = asyncio.Semaphore(max_concurrent)
    chunk_size = max(max_concurrent * 5, 10)
    processed_claims = 0
    successful_claims = 0
    failed_claims = 0

    await checkpoint_recorder.record(
        "phase2_start",
        "Phase 2 started: paginated retrieval and concurrent processing",
    )

    async def _process_one(claim: StoredClaim) -> dict[str, Any]:
        async with semaphore:
            try:
                raise_if_interrupt_requested("phase2._process_one")
                nonlocal processor
                nonlocal status_updater
                if status_updater is None:
                    status_updater = status_updater_factory()
                if hasattr(status_updater, "run_async"):
                    status_result = status_updater.run_async(
                        claim=claim,
                        status="in_progress",
                    )
                else:
                    status_result = status_updater.run(
                        claim=claim,
                        status="in_progress",
                    )
                await _maybe_await(status_result)
                if processor is None:
                    processor = processor_factory()
                return await processor.run_async(
                    claim=claim,
                    connection_id=connection_id,
                    is_notes=is_notes,
                )
            except Exception as exc:
                current_exc = exc
                while current_exc is not None:
                    if isinstance(current_exc, InterruptException):
                        raise
                    current_exc = current_exc.__cause__ or current_exc.__context__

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
        raise_if_interrupt_requested("phase2.page_fetch")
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
        del page_result

        logger.info(
            "Page %s: %s claims, total=%s, has_more=%s",
            page_number,
            len(page_claims),
            total_count,
            has_more,
        )
        await checkpoint_recorder.record(
            f"phase2_page_{page_number}_fetched",
            (
                "Fetched page of unprocessed claims "
                f"(page={page_number}, count={len(page_claims)}, "
                f"has_more={has_more})"
            ),
        )

        if not page_claims:
            break

        page_chunk = 0
        while page_claims:
            raise_if_interrupt_requested("phase2.chunk_start")
            page_chunk += 1
            chunk = page_claims[:chunk_size]
            page_claims = page_claims[chunk_size:]
            chunk_results = await asyncio.gather(
                *[_process_one(claim) for claim in chunk]
            )
            chunk_failures = []

            for result in chunk_results:
                claim_id = result.get("claim_id")
                status = result.get("status", "unknown")
                error = result.get("error", "No error details")

                if status == "completed":
                    successful_claims += 1
                    logger.info("Claim %s: %s", claim_id, status)
                else:
                    failed_claims += 1
                    chunk_failures.append(f"{claim_id}: {error}" if claim_id else error)
                    logger.error("Claim %s: %s - Error: %s", claim_id, status, error)

                processed_claims += 1

            await checkpoint_recorder.record(
                f"phase2_page_{page_number}_chunk_{page_chunk}_processed",
                (
                    "Processed page chunk "
                    f"(page={page_number}, chunk={page_chunk}, "
                    f"size={len(chunk)}, failures={len(chunk_failures)})"
                ),
                status=(
                    ExecutionStepStatus.FAILED
                    if chunk_failures and len(chunk_failures) == len(chunk)
                    else ExecutionStepStatus.SUCCESS
                ),
                error=(
                    {
                        "type": "ChunkProcessingFailure",
                        "message": "; ".join(chunk_failures[:5]),
                    }
                    if chunk_failures
                    else None
                ),
            )

            del chunk, chunk_results
            raise_if_interrupt_requested("phase2.chunk_complete")

        del page_claims
        release_native_memory()

        if not has_more:
            break

        offset += batch_size
        page_number += 1

    return Phase2ProcessingResult(
        processed_claims=processed_claims,
        successful_claims=successful_claims,
        failed_claims=failed_claims,
    )


@component
class UnprocessedClaimsCollector:
    """Collect all unprocessed claims with pagination."""

    def __init__(
        self,
        retriever: ClaimProcessingElasticRetrieverNode | None = None,
    ) -> None:
        """Initialize the collector with an optional retriever override."""
        self.retriever = retriever or ClaimProcessingElasticRetrieverNode()

    @component.output_types(claims=list[StoredClaim], total_count=int, skipped=bool)
    def run(
        self,
        org_id: str,
        batch_size: int = 100,
        should_process: bool = True,
        trigger: list[StoredClaim] | None = None,
    ) -> dict[str, Any]:
        """Enforce async-only execution."""
        raise NotImplementedError(
            "UnprocessedClaimsCollector only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(claims=list[StoredClaim], total_count=int, skipped=bool)
    async def run_async(
        self,
        org_id: str,
        batch_size: int = 100,
        should_process: bool = True,
        trigger: list[StoredClaim] | None = None,
    ) -> dict[str, Any]:
        """Collect all unprocessed claims across paginated retrievals."""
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
        """Enforce async-only execution."""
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
        """Process claims concurrently and aggregate the resulting statuses."""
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
        processor = unified_claim_processor.UnifiedClaimProcessor()
        chunk_size = max(max_concurrent * 10, 30)
        processed_claims = 0
        successful_claims = 0
        failed_claims = 0
        results: list[dict[str, Any]] = []

        async def process_single_claim_with_semaphore(claim: StoredClaim) -> dict:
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

        while claims:
            chunk = claims[:chunk_size]
            claims = claims[chunk_size:]
            chunk_results = await asyncio.gather(
                *[process_single_claim_with_semaphore(claim) for claim in chunk]
            )

            for result in chunk_results:
                claim_id = result.get("claim_id")
                status = result.get("status", "unknown")
                error = result.get("error", "No error details")

                if status == "completed":
                    successful_claims += 1
                    logger.info("Claim %s: %s", claim_id, status)
                else:
                    failed_claims += 1
                    logger.error("Claim %s: %s - Error: %s", claim_id, status, error)

                processed_claims += 1
                results.append(result)

        return {
            "results": results,
            "processed_claims": processed_claims,
            "successful_claims": successful_claims,
            "failed_claims": failed_claims,
        }

"""Denied claims remediation pipeline orchestration facade."""

from __future__ import annotations

import importlib
import time
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException
from haystack import AsyncPipeline, tracing
from httpx import HTTPStatusError
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_executions import ExecutionStatus, ExecutionStepStatus
from library_ai_logging.logging_config import setup_logging

from app.api.v1.endpoints.pipelines import require_icd10_corpus_ready
from app.core.config import settings
from app.execution import ConnectionGoneException, InterruptException
from app.pipelines.clinical_notes import PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY
from app.pipelines.denied_claims_remediation.checkpoints import (
    Phase2CheckpointRecorder,
)
from app.pipelines.denied_claims_remediation.phase1 import (
    build_phase1_pipeline,
    run_phase1,
)
from app.pipelines.denied_claims_remediation.phase2 import (
    Phase2ProcessingResult,
    run_phase2,
)
from app.pipelines.denied_claims_remediation.results import build_timed_response
from app.services.feature_flag_service import feature_flag_service

logger = setup_logging()


def _package_api():
    """Load the package namespace so tests can patch compatibility exports."""
    return importlib.import_module("app.pipelines.denied_claims_remediation")


def _set_final_execution_status_hint(status: ExecutionStatus) -> None:
    """Record the final terminal execution status without persisting it mid-run."""
    from app.observability.haystack_tracer import HaystackExecutionTracer

    tracer = getattr(tracing.tracer, "actual_tracer", None)
    if not isinstance(tracer, HaystackExecutionTracer):
        return

    context = HaystackExecutionTracer.get_context()
    if not context or not context.execution_id:
        return

    tracer.set_final_status_hint(context.execution_id, status)


async def _update_connection_last_processed(connection_id: str) -> None:
    """Update the connection watermark after a completed workflow run."""
    connections_client = ConnectionsServiceClient()
    current_time = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    try:
        await connections_client.update_last_processed_at(
            connection_id,
            current_time,
        )
    finally:
        await connections_client.close()


def _should_update_last_processed(result: Phase2ProcessingResult) -> bool:
    """Return whether the completed phase-2 result should advance the watermark."""
    if result.processed_claims == 0:
        return True
    return result.successful_claims > 0


def _phase1_enqueue_complete(phase1_result: dict[str, Any]) -> bool:
    """Return whether phase 1 stored every claim that survived dedupe."""
    filtered_claims = phase1_result.get("existing_claims_filter", {}).get(
        "filtered_claims"
    )
    stored_claims = phase1_result.get("claim_processing", {}).get("stored_claims")
    if not isinstance(filtered_claims, list) or not isinstance(stored_claims, list):
        return False
    return len(stored_claims) >= len(filtered_claims)


class DeniedClaimsRemediationPipeline:
    """Haystack pipeline wrapper for denied claims remediation."""

    def __init__(self, *, enable_tracing: bool = False):
        """Initialize the pipeline and build the phase-1 Haystack graph."""
        self.enable_tracing = enable_tracing

        if enable_tracing:
            self._setup_tracing()

        self.pipeline = AsyncPipeline()
        self._build_pipeline()

    def _setup_tracing(self) -> None:
        import logging

        from haystack import tracing
        from haystack.tracing.logging_tracer import LoggingTracer

        logging.getLogger("haystack").setLevel(logging.DEBUG)
        tracing.tracer.is_content_tracing_enabled = True
        tracing.enable_tracing(LoggingTracer())

    def _build_pipeline(self) -> None:
        package_api = _package_api()
        build_phase1_pipeline(
            self.pipeline,
            denied_claims_retriever_cls=(
                package_api.VendorAwareDeniedClaimsRetrieverNode
            ),
            denied_claims_retriever_adapter_cls=package_api.DeniedClaimsRetrieverAdapter,
            claims_presence_gate_cls=package_api.ClaimsPresenceGate,
            claim_processing_filter_cls=package_api.ClaimProcessingElasticFilterNode,
            existing_claims_filter_cls=package_api.ExistingClaimsFilterWithFallback,
            claim_processing_pusher_cls=package_api.ClaimProcessingElasticPusherNode,
            claim_processing_pusher_adapter_cls=(
                package_api.ClaimProcessingElasticPusherAdapter
            ),
            indexing_wait_cls=package_api.ElasticsearchIndexingWait,
        )

    async def run(
        self,
        connection_id: str,
        org_id: str,
        run_by_timestamp: str | None = None,
        is_notes: str = "false",
        max_concurrent: int = settings.MAX_CONCURRENT_CLAIMS,
        batch_size: int = 100,
    ) -> dict[str, Any]:
        """Run the complete denied claims remediation flow."""
        start_time = time.time()
        logger.info("STARTING PIPELINE: org_id=%s", org_id)
        package_api = _package_api()
        checkpoint_recorder = Phase2CheckpointRecorder.from_current_context(
            tracer_cls=package_api.HaystackExecutionTracer,
            execution_recorder_cls=package_api.ExecutionRecorder,
        )
        execution_id = checkpoint_recorder.execution_id

        try:
            preflight_response = await self._verify_connection_exists(
                connection_id,
                execution_id,
                start_time,
            )
            if preflight_response:
                return preflight_response

            icd10_preflight_response = await self._verify_icd10_corpus_exists(
                execution_id=execution_id,
                start_time=start_time,
            )
            if icd10_preflight_response:
                return icd10_preflight_response

            phase1_result = await run_phase1(
                self.pipeline,
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
            )
            has_claims = phase1_result.get("claims_presence_gate", {}).get(
                "has_claims", False
            )
            if not _phase1_enqueue_complete(phase1_result):
                raise RuntimeError(
                    "Phase 1 did not enqueue all filtered denied claims. "
                    "Connection watermark was not advanced."
                )

            if not has_claims:
                logger.info(
                    "No newly retrieved claims; continuing to phase 2 backlog pickup"
                )

            phase2_result = await run_phase2(
                org_id=org_id,
                connection_id=connection_id,
                is_notes=is_notes,
                max_concurrent=max_concurrent,
                batch_size=batch_size,
                retriever=package_api.ClaimProcessingElasticRetrieverNode(),
                processor_factory=package_api.unified_claim_processor.UnifiedClaimProcessor,
                status_updater_factory=package_api.ClaimProcessingStatusElasticUpdateNode,
                checkpoint_recorder=checkpoint_recorder,
            )

            if phase2_result.processed_claims == 0:
                logger.info("No unprocessed claims found")
                await checkpoint_recorder.record(
                    "phase2_no_unprocessed_claims",
                    "Phase 2 completed with zero unprocessed claims",
                )
                await _update_connection_last_processed(connection_id)
                return build_timed_response(
                    status="completed",
                    message=(
                        "No claims found"
                        if not has_claims
                        else "No unprocessed claims to process"
                    ),
                    execution_id=execution_id,
                    start_time=start_time,
                )

            logger.info(
                "Pipeline completed with processed=%s success=%s failed=%s",
                phase2_result.processed_claims,
                phase2_result.successful_claims,
                phase2_result.failed_claims,
            )
            all_phase2_claims_failed = (
                phase2_result.processed_claims > 0
                and phase2_result.successful_claims == 0
                and phase2_result.failed_claims > 0
            )
            await checkpoint_recorder.record(
                "phase2_complete",
                (
                    "Phase 2 complete "
                    f"(processed={phase2_result.processed_claims}, "
                    f"success={phase2_result.successful_claims}, "
                    f"failed={phase2_result.failed_claims})"
                ),
                execution_status=(
                    ExecutionStatus.FAILED
                    if all_phase2_claims_failed
                    else ExecutionStatus.RUNNING
                ),
            )
            if all_phase2_claims_failed:
                _set_final_execution_status_hint(ExecutionStatus.FAILED)
            elif _should_update_last_processed(phase2_result):
                await _update_connection_last_processed(connection_id)

            return build_timed_response(
                status="failed" if all_phase2_claims_failed else "completed",
                message=(
                    "All phase 2 claims failed"
                    if all_phase2_claims_failed
                    else "Pipeline completed"
                ),
                execution_id=execution_id,
                start_time=start_time,
                claims_processed=phase2_result.processed_claims,
                successful_claims=phase2_result.successful_claims,
                failed_claims=phase2_result.failed_claims,
            )

        except Exception as error:
            return await self._handle_run_exception(
                error=error,
                connection_id=connection_id,
                execution_id=execution_id,
                start_time=start_time,
                checkpoint_recorder=checkpoint_recorder,
            )

    async def _verify_connection_exists(
        self,
        connection_id: str,
        execution_id: str | None,
        start_time: float,
    ) -> dict[str, Any] | None:
        package_api = _package_api()
        connection_client = package_api.ConnectionsServiceClient()
        try:
            await connection_client.get_connection(connection_id)
            logger.info(
                "Pre-flight connection check passed for connection_id=%s",
                connection_id,
                extra={"connection_id": connection_id},
            )
        except HTTPStatusError as connection_error:
            if connection_error.response.status_code == 404:
                logger.warning(
                    "Connection %s not found; aborting pipeline before Phase 1",
                    connection_id,
                    extra={"connection_id": connection_id},
                )
                return build_timed_response(
                    status="failed",
                    message=f"Connection not found: {connection_id}",
                    execution_id=execution_id,
                    start_time=start_time,
                )
            raise
        except package_api.ConnectionsServiceUnavailable:
            logger.warning(
                "Connections service unavailable during pre-flight check for %s; "
                "proceeding with pipeline",
                connection_id,
                extra={"connection_id": connection_id},
            )
        finally:
            await connection_client.close()

        return None

    async def _verify_icd10_corpus_exists(
        self,
        *,
        execution_id: str | None,
        start_time: float,
    ) -> dict[str, Any] | None:
        """Best-effort single preflight for ICD-10 corpus readiness."""
        flag_detail = await feature_flag_service.get_variation_detail(
            PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY,
            default=False,
            service_name="service-ai-workflow",
            environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
            feature_area="process-single-claim-enhanced",
        )
        if not flag_detail.get("value"):
            return None

        fiscal_year = str(datetime.now(UTC).year)
        try:
            await require_icd10_corpus_ready(fiscal_year=fiscal_year)
            logger.info(
                "Pre-flight ICD-10 corpus check passed for fiscal_year=%s",
                fiscal_year,
                extra={"fiscal_year": fiscal_year},
            )
        except HTTPException as corpus_error:
            if corpus_error.status_code == 422:
                logger.warning(
                    "ICD-10 corpus pre-flight check failed for fiscal_year=%s: %s",
                    fiscal_year,
                    corpus_error.detail,
                    extra={"fiscal_year": fiscal_year},
                )
                return build_timed_response(
                    status="failed",
                    message=str(corpus_error.detail),
                    execution_id=execution_id,
                    start_time=start_time,
                )
            raise

        return None

    async def _handle_run_exception(
        self,
        *,
        error: Exception,
        connection_id: str,
        execution_id: str | None,
        start_time: float,
        checkpoint_recorder: Phase2CheckpointRecorder,
    ) -> dict[str, Any]:
        if isinstance(error, ConnectionGoneException):
            logger.warning(
                "Pipeline halted: connection %s was deleted during processing",
                connection_id,
                extra={"connection_id": connection_id},
            )
            await checkpoint_recorder.record(
                "phase2_connection_gone",
                f"Pipeline halted: connection {connection_id} no longer exists",
                status=ExecutionStepStatus.FAILED,
                error={"type": "ConnectionGoneException", "message": str(error)},
            )
            return build_timed_response(
                status="failed",
                message=f"Connection not found: {connection_id}",
                execution_id=execution_id,
                start_time=start_time,
            )

        current_exc = error
        while current_exc is not None:
            if isinstance(current_exc, InterruptException):
                raise error
            current_exc = current_exc.__cause__ or current_exc.__context__

        logger.error("PIPELINE FAILED: %s", error, exc_info=True)
        await checkpoint_recorder.record(
            "phase2_failed",
            "Phase 2 failed while processing claims",
            status=ExecutionStepStatus.FAILED,
            error={"type": type(error).__name__, "message": str(error)},
        )
        return build_timed_response(
            status="failed",
            message=f"Pipeline failed: {str(error)}",
            execution_id=execution_id,
            start_time=start_time,
        )

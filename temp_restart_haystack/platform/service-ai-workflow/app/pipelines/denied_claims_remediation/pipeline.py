"""Denied claims remediation pipeline orchestration facade."""

from __future__ import annotations

import importlib
import time
from typing import Any

from haystack import AsyncPipeline
from httpx import HTTPStatusError
from library_ai_executions import ExecutionStepStatus
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.execution import ConnectionGoneException, InterruptException
from app.pipelines.denied_claims_remediation.checkpoints import (
    Phase2CheckpointRecorder,
)
from app.pipelines.denied_claims_remediation.phase1 import (
    build_phase1_pipeline,
    run_phase1,
)
from app.pipelines.denied_claims_remediation.phase2 import run_phase2
from app.pipelines.denied_claims_remediation.results import build_timed_response

logger = setup_logging()


def _package_api():
    """Load the package namespace so tests can patch compatibility exports."""
    return importlib.import_module("app.pipelines.denied_claims_remediation")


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
            denied_claims_retriever_cls=package_api.DeniedClaimsRetrieverNode,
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

            phase1_result = await run_phase1(
                self.pipeline,
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
            )
            has_claims = phase1_result.get("claims_presence_gate", {}).get(
                "has_claims", False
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
            await checkpoint_recorder.record(
                "phase2_complete",
                (
                    "Phase 2 complete "
                    f"(processed={phase2_result.processed_claims}, "
                    f"success={phase2_result.successful_claims}, "
                    f"failed={phase2_result.failed_claims})"
                ),
            )

            return build_timed_response(
                status="completed",
                message="Pipeline completed",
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

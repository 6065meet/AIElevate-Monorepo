"""Processes a single claim through master_schema + single_claim pipelines."""

from typing import Any

from haystack import AsyncPipeline
from httpx import HTTPStatusError
from library_ai_logging.logging_config import setup_logging

from app.components.gateways.claim_processing import (
    ClaimProcessingStatusElasticUpdateNode,
)
from app.core.config import settings
from app.execution import ConnectionGoneException, InterruptException
from app.models.denied_claims import StoredClaim
from app.observability import described_component as component
from app.pipelines.clinical_notes import (
    PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY,
)
from app.pipelines.master_schema.processors.master_schema import (
    MasterSchemaProcessor,
)
from app.pipelines.process_single_claim.processors.process_single_claim import (
    ProcessSingleClaimPipeline,
)
from app.pipelines.process_single_claim_enhanced import (
    ProcessSingleClaimEnhancedPipeline,
)
from app.pipelines.registry import get_pipeline, register_pipeline
from app.services.feature_flag_service import feature_flag_service

from .aggregators import ClaimProcessingResultAggregator
from .delays import ElasticsearchIndexingDelay
from .gates import ShouldProceedGate
from .validation import MasterSchemaResultValidator

# Preserve the module-level patch target used by existing tests.
asyncio = __import__(
    "app.pipelines.denied_claims_remediation.processors.delays",
    fromlist=["asyncio"],
).asyncio

logger = setup_logging()


def _build_unified_claim_pipeline() -> AsyncPipeline:
    from app.components.gateways.claim_notes import ClaimNotesPusherNode

    pipeline = AsyncPipeline()

    # ====================================================================
    # STAGE 1: Master Schema Generation
    # ====================================================================
    pipeline.add_component("master_schema_processor", MasterSchemaProcessor())

    # ====================================================================
    # STAGE 2: Master Schema Result Validation
    # ====================================================================
    pipeline.add_component("master_schema_validator", MasterSchemaResultValidator())

    pipeline.connect(
        "master_schema_processor.elastic_write_result",
        "master_schema_validator.save_result",
    )
    pipeline.connect(
        "master_schema_processor.claim_id",
        "master_schema_validator.claim_id",
    )

    # ====================================================================
    # STAGE 3: Elasticsearch Indexing Delay
    # ====================================================================
    pipeline.add_component("es_indexing_delay", ElasticsearchIndexingDelay())

    pipeline.connect("master_schema_validator.claim_id", "es_indexing_delay.claim_id")
    pipeline.connect("master_schema_validator.org_id", "es_indexing_delay.org_id")

    # ====================================================================
    # STAGE 4: Process Single Claim
    # ====================================================================
    pipeline.add_component("should_proceed_gate", ShouldProceedGate())

    pipeline.connect(
        "master_schema_validator.should_proceed",
        "should_proceed_gate.should_proceed",
    )
    pipeline.connect(
        "es_indexing_delay.claim_id",
        "should_proceed_gate.claim_id",
    )
    pipeline.connect(
        "es_indexing_delay.org_id",
        "should_proceed_gate.org_id",
    )

    pipeline.add_component("process_single_claim", _build_single_claim_component())

    pipeline.connect(
        "should_proceed_gate.claim_id",
        "process_single_claim.claim_id",
    )
    pipeline.connect(
        "should_proceed_gate.org_id",
        "process_single_claim.organization_id",
    )

    # ====================================================================
    # STAGE 5: Claim Notes Push
    # ====================================================================
    pipeline.add_component("claim_notes_pusher", ClaimNotesPusherNode())

    pipeline.connect(
        "process_single_claim.frontend_output",
        "claim_notes_pusher.claim_data",
    )
    pipeline.connect(
        "should_proceed_gate.claim_id",
        "claim_notes_pusher.claim_id",
    )
    pipeline.connect(
        "should_proceed_gate.org_id",
        "claim_notes_pusher.org_id",
    )
    pipeline.connect(
        "master_schema_processor.master_schema_json",
        "claim_notes_pusher.master_schema_json",
    )

    # ====================================================================
    # STAGE 6: Result Aggregation
    # ====================================================================
    pipeline.add_component("result_aggregator", ClaimProcessingResultAggregator())

    pipeline.connect(
        "master_schema_validator.master_schema_success",
        "result_aggregator.master_schema_success",
    )
    pipeline.connect(
        "master_schema_validator.claim_id",
        "result_aggregator.claim_id",
    )
    pipeline.connect(
        "master_schema_validator.es_doc_id",
        "result_aggregator.es_doc_id",
    )
    pipeline.connect(
        "process_single_claim.save_result",
        "result_aggregator.single_claim_result",
    )
    pipeline.connect(
        "claim_notes_pusher.result",
        "result_aggregator.notes_push_result",
    )

    # ====================================================================
    # STAGE 7: Status Update
    # ====================================================================
    pipeline.add_component(
        "claim_processing_status_updater",
        ClaimProcessingStatusElasticUpdateNode(),
    )

    pipeline.connect(
        "result_aggregator.final_status",
        "claim_processing_status_updater.status",
    )
    pipeline.connect(
        "result_aggregator.processing_result",
        "claim_processing_status_updater.result",
    )

    return pipeline


def _build_single_claim_component() -> Any:
    """Build the runtime dispatcher for the single-claim pipeline."""
    return FeatureFlaggedSingleClaimProcessor()


@component
class FeatureFlaggedSingleClaimProcessor:
    """Dispatch single-claim processing based on the current feature-flag state."""

    def __init__(self) -> None:
        """Initialize both single-claim variants once for reuse."""
        self.legacy_pipeline = ProcessSingleClaimPipeline()
        self.enhanced_pipeline = ProcessSingleClaimEnhancedPipeline()

    async def _get_selected_pipeline(self) -> tuple[Any, str, dict[str, Any]]:
        """Select the current single-claim pipeline from the feature flag."""
        flag_detail = await feature_flag_service.get_variation_detail(
            PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY,
            default=False,
            service_name="service-ai-workflow",
            environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
            feature_area="process-single-claim-enhanced",
        )
        if flag_detail["value"]:
            return self.enhanced_pipeline, "enhanced", flag_detail
        return self.legacy_pipeline, "legacy", flag_detail

    @component.output_types(
        save_result=dict[str, Any],
        frontend_output=dict[str, Any],
    )
    def run(
        self,
        claim_id: str,
        organization_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Execute the component asynchronously."""
        raise NotImplementedError(
            "FeatureFlaggedSingleClaimProcessor only supports async execution. "
            "Use run_async() instead."
        )

    @component.output_types(
        save_result=dict[str, Any],
        frontend_output=dict[str, Any],
    )
    async def run_async(
        self,
        claim_id: str,
        organization_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Route the claim through the currently selected single-claim pipeline."""
        pipeline, variant, flag_detail = await self._get_selected_pipeline()
        raw_flag_reason = flag_detail.get("reason")
        flag_reason = raw_flag_reason if isinstance(raw_flag_reason, dict) else {}
        if flag_reason.get("kind") == "ERROR":
            logger.warning(
                "Feature flag evaluation fell back to default for process_single_claim",
                extra={
                    "flag_key": PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY,
                    "flag_value": flag_detail.get("value"),
                    "flag_reason": raw_flag_reason,
                    "flag_environment": settings.AILEVATE_CUSTOMER_ENVIRONMENT,
                    "selected_variant": variant,
                },
            )
        logger.info(
            "Using %s process_single_claim pipeline",
            variant,
            extra={
                "flag_key": PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY,
                "flag_value": flag_detail.get("value"),
                "flag_reason": raw_flag_reason,
                "flag_environment": settings.AILEVATE_CUSTOMER_ENVIRONMENT,
                "selected_variant": variant,
            },
        )
        return await pipeline.run_async(
            claim_id=claim_id,
            organization_id=organization_id,
            **kwargs,
        )


class UnifiedClaimProcessor:
    """Async pipeline processor for unified claim through master_schema + single_claim.

    This is a Haystack SuperComponent/pipeline that processes one claim through:
    1. Master Schema sub-pipeline - generates master schema document
    2. Validation - checks if master schema succeeded
    3. Single Claim sub-pipeline - performs claim remediation analysis (conditional)
    4. Result aggregation - determines final status
    5. Status update - persists final status to database

    Business Logic:
    - If master schema fails, single claim processing is skipped
    - Final status: "completed" (both succeed), "partial" (one succeeds),
      "failed" (neither succeeds)

    Inputs:
        claim: StoredClaim object with claim metadata
        connection_id: Database connection identifier
        is_notes: String flag for notes processing

    Outputs:
        result: Final processing result with status and success flags
    """

    def __init__(self) -> None:
        """Initialize the single claim processor pipeline."""
        self.pipeline: AsyncPipeline | None = None
        # Shared status-updater for error paths — avoids creating a new
        # DataServiceClient (and its underlying httpx.AsyncClient) on every
        # failed claim, which leaked one connection-pool per error.
        self._error_status_updater: ClaimProcessingStatusElasticUpdateNode | None = None

    async def run_async(
        self,
        claim: StoredClaim,
        connection_id: str,
        is_notes: str = "false",
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Process a single claim through the connected pipeline.

        Args:
            claim: StoredClaim object with claim_id, trans_id, org_id
            connection_id: Database connection identifier
            is_notes: String flag for notes processing (default: "false")
            **kwargs: Additional optional parameters (unused)

        Returns:
            dict with claim_id, status, master_schema_success,
            single_claim_success, es_doc_id

        """
        from library_ai_executions import ExecutionContext

        from app.observability import HaystackExecutionTracer

        if self.pipeline is None:
            self.pipeline = await get_pipeline("unified_claim_processor")

        claim_id = claim.claim_id
        org_id = claim.org_id

        logger.info(
            "Processing claim_id=%s, trans_id=%s, org_id=%s, is_notes=%s",
            claim_id,
            claim.trans_id,
            org_id,
            is_notes,
        )

        # Update execution context with claim_id for per-claim tracing
        current_context = HaystackExecutionTracer.get_context()
        if current_context:
            # Create new context with claim_id added
            updated_context = ExecutionContext(
                organization_id=current_context.organization_id,
                pipeline_name=current_context.pipeline_name,
                execution_id=current_context.execution_id,
                claim_id=claim_id,
            )
            token = HaystackExecutionTracer.set_context(updated_context)
        else:
            token = None

        try:
            # Execute the connected pipeline
            result = await self.pipeline.run_async(
                data={
                    # Inputs for master_schema_processor
                    "master_schema_processor": {
                        "claim_id": claim_id,
                        "trans_id": claim.trans_id,
                        "connection_id": connection_id,
                        "org_id": org_id,
                    },
                    # Inputs for master_schema_validator
                    "master_schema_validator": {
                        "org_id": org_id,
                    },
                    # Inputs for claim_notes_pusher
                    "claim_notes_pusher": {
                        "connection_id": connection_id,
                        "is_notes": is_notes,
                    },
                    # Inputs for claim_processing_status_updater
                    "claim_processing_status_updater": {
                        "claim": claim,
                    },
                },
                # Only retain result_aggregator — the sole output read
                # below.  Omitting the other three (master_schema_processor,
                # process_single_claim, claim_notes_pusher) lets Haystack
                # discard their large intermediate payloads sooner, reducing
                # per-claim memory when processing thousands concurrently.
                include_outputs_from={
                    "result_aggregator",
                },
            )

            # Extract aggregated results
            aggregator_output = result.get("result_aggregator", {})

            # Explicitly drop the large pipeline result dict so the GC can
            # reclaim the intermediate payloads (master-schema JSON, LLM
            # responses, frontend data) that are still referenced by it.
            del result

            return {
                "claim_id": aggregator_output.get("claim_id", claim_id),
                "status": aggregator_output.get("final_status", "failed"),
                "master_schema_success": aggregator_output.get(
                    "master_schema_success", False
                ),
                "single_claim_success": aggregator_output.get(
                    "single_claim_success", False
                ),
                "es_doc_id": aggregator_output.get("es_doc_id"),
                "claim_doc_id": aggregator_output.get("claim_doc_id"),
            }

        except Exception as e:
            # Re-raise interrupt exceptions — they must propagate all the way
            # up to stop the outer pipeline.  PipelineRuntimeError from
            # Haystack wraps InterruptException as __cause__.
            _exc = e
            while _exc is not None:
                if isinstance(_exc, InterruptException):
                    raise
                _exc = _exc.__cause__ or _exc.__context__

            # Detect a 404 "Connection not found" response anywhere in the
            # exception chain.  Each SQL gateway node wraps HTTPStatusError
            # in RuntimeError; Haystack wraps that in PipelineRuntimeError.
            # Converting it to ConnectionGoneException (a subclass of
            # InterruptException) causes _process_one() to re-raise it,
            # which stops the entire pipeline rather than absorbing it as a
            # per-claim failure and hammering the connection-manager pod.
            _cursor = e
            while _cursor is not None:
                if (
                    isinstance(_cursor, HTTPStatusError)
                    and _cursor.response.status_code == 404
                ):
                    try:
                        _body = _cursor.response.json()
                        _detail = (
                            _body.get("detail", "") if isinstance(_body, dict) else ""
                        )
                    except Exception:
                        _detail = _cursor.response.text or ""
                    if (
                        "connection" in _detail.lower()
                        and "not found" in _detail.lower()
                    ):
                        raise ConnectionGoneException(
                            f"Connection {connection_id} was deleted during "
                            "pipeline run"
                        ) from e
                _cursor = _cursor.__cause__ or _cursor.__context__

            logger.error(
                f"Pipeline execution failed for claim_id={claim_id}: {str(e)}",
                exc_info=True,
            )

            # Update status to failed on error with error details in processing_result
            try:
                error_result = {
                    "final_status": "failed",
                    "master_schema_success": False,
                    "single_claim_success": False,
                    "error": str(e),
                    "error_type": type(e).__name__,
                }
                # Re-use a single status-updater instance instead of creating
                # a new ClaimProcessingStatusElasticUpdateNode() per failure.
                # Each new instance allocates an httpx.AsyncClient that is
                # never closed, leaking one connection-pool per errored claim.
                if self._error_status_updater is None:
                    self._error_status_updater = (
                        ClaimProcessingStatusElasticUpdateNode()
                    )
                await self._error_status_updater.run_async(
                    claim=claim, status="failed", result=error_result, error=str(e)
                )
            except Exception as update_error:
                logger.error(
                    f"Failed to update status for claim_id={claim_id}: {update_error}"
                )

            return {
                "claim_id": claim_id,
                "status": "failed",
                "error": str(e),
                "master_schema_success": False,
                "single_claim_success": False,
            }

        finally:
            # Restore original context
            if token is not None:
                HaystackExecutionTracer.reset_context(token)

    async def run(
        self,
        claim: StoredClaim,
        connection_id: str,
        is_notes: str = "false",
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Process a single claim through the connected pipeline.

        This is an async wrapper that delegates to run_async for Haystack compatibility.

        Args:
            claim: StoredClaim object with claim_id, trans_id, org_id
            connection_id: Database connection identifier
            is_notes: String flag for notes processing (default: "false")
            **kwargs: Additional optional parameters

        Returns:
            dict with claim_id, status, master_schema_success,
            single_claim_success, es_doc_id

        """
        return await self.run_async(claim, connection_id, is_notes, **kwargs)


register_pipeline(
    "unified_claim_processor",
    _build_unified_claim_pipeline,
)

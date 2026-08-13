"""Processes a single claim through master_schema + single_claim pipelines."""

import asyncio
from typing import Any

from haystack import AsyncPipeline, component, super_component
from library_ai_logging.logging_config import setup_logging

from app.components.gateways.claim_notes_pusher import ClaimNotesPusherNode
from app.components.gateways.claim_status_updater import ClaimStatusUpdaterNode
from app.components.processors.master_schema.master_schema import (
    MasterSchemaProcessor,
)
from app.components.processors.process_single_claim.process_single_claim import (
    ProcessSingleClaimPipeline,
)
from app.models.denied_claims import StoredClaim

logger = setup_logging()


@component
class MasterSchemaResultValidator:
    """Validates master schema result and determines if single claim should proceed.

    Business Logic:
    - If master schema succeeds (result="created" or "updated"), allow
      single claim processing
    - If master schema fails, skip single claim processing
    """

    @component.output_types(
        should_proceed=bool,
        es_doc_id=str,
        master_schema_success=bool,
        claim_id=str,
        org_id=str,
    )
    def run(
        self,
        save_result: dict[str, Any],
        claim_id: str,
        org_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Sync wrapper - raises error as this component requires async."""
        raise NotImplementedError(
            "MasterSchemaResultValidator only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(
        should_proceed=bool,
        es_doc_id=str,
        master_schema_success=bool,
        claim_id=str,
        org_id=str,
    )
    async def run_async(
        self,
        save_result: dict[str, Any],
        claim_id: str,
        org_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Check if master schema succeeded.

        Args:
            save_result: Elasticsearch save result containing doc_id and result status
            claim_id: Claim identifier (passed through from initial input)
            org_id: Organization identifier (passed through from initial input)
            **kwargs: Additional passthrough values (unused)

        """
        # Check if master schema was successfully saved
        result_status = save_result.get("result", "")
        success = result_status in ["created", "updated"]
        es_doc_id = save_result.get("doc_id", "")

        if success:
            logger.info(
                f"Master schema SUCCESS for claim_id={claim_id}, doc_id={es_doc_id}"
            )
        else:
            logger.warning(f"Master schema FAILED for claim_id={claim_id}")

        return {
            "should_proceed": success,
            "es_doc_id": es_doc_id,
            "master_schema_success": success,
            "claim_id": claim_id,
            "org_id": org_id,
        }


@component
class ElasticsearchIndexingDelay:
    """Adds 3-second delay for Elasticsearch indexing before single claim processing.

    Business requirement: Wait for ES to index master_schema before querying
    in single claim.
    """

    @component.output_types(claim_id=str, org_id=str)
    def run(
        self,
        claim_id: str,
        org_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Sync wrapper - raises error as this component requires async."""
        raise NotImplementedError(
            "ElasticsearchIndexingDelay only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(claim_id=str, org_id=str)
    async def run_async(
        self,
        claim_id: str,
        org_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Wait 3 seconds then pass through inputs."""
        logger.info(f"Waiting 3s for ES indexing for claim_id={claim_id}")
        await asyncio.sleep(3)
        logger.info(f"ES indexing wait complete for claim_id={claim_id}")

        return {
            "claim_id": claim_id,
            "org_id": org_id,
        }


@component
class ClaimProcessingResultAggregator:
    """Aggregates master schema and single claim results to determine final status.

    Business Logic:
    - completed: Both master schema AND single claim succeeded
    - partial: Either master schema OR single claim succeeded (but not both)
    - failed: Both failed
    """

    @component.output_types(
        final_status=str,
        claim_id=str,
        master_schema_success=bool,
        single_claim_success=bool,
        es_doc_id=str,
        claim_doc_id=str,
    )
    def run(
        self,
        master_schema_success: bool,
        claim_id: str,
        es_doc_id: str,
        single_claim_result: dict[str, Any] | None = None,
        notes_push_result: dict[str, Any] | None = None,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Sync wrapper - raises error as this component requires async."""
        raise NotImplementedError(
            "ClaimProcessingResultAggregator only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(
        final_status=str,
        claim_id=str,
        master_schema_success=bool,
        single_claim_success=bool,
        es_doc_id=str,
        claim_doc_id=str,
    )
    async def run_async(
        self,
        master_schema_success: bool,
        claim_id: str,
        es_doc_id: str,
        single_claim_result: dict[str, Any] | None = None,
        notes_push_result: dict[str, Any] | None = None,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Determine final status based on both pipeline results.

        Args:
            master_schema_success: Whether master schema succeeded
            claim_id: Claim identifier
            es_doc_id: Master schema ES document ID
            single_claim_result: Save result from process_single_claim
                (contains doc_id and result)
            notes_push_result: Result from claim notes pusher (triggers execution)
            **kwargs: Additional passthrough values (unused)

        """
        # Extract single claim success and doc_id from save_result
        single_claim_success = False
        claim_doc_id = None

        if single_claim_result:
            single_claim_success = single_claim_result.get("result") == "created"
            claim_doc_id = single_claim_result.get("doc_id")

        if master_schema_success and single_claim_success:
            final_status = "completed"
        elif master_schema_success or single_claim_success:
            final_status = "partial"
        else:
            final_status = "failed"

        logger.info(
            f"Final status for claim_id={claim_id}: {final_status} "
            f"(master={master_schema_success}, single={single_claim_success})"
        )

        return {
            "final_status": final_status,
            "claim_id": claim_id,
            "master_schema_success": master_schema_success,
            "single_claim_success": single_claim_success,
            "es_doc_id": es_doc_id,
            "claim_doc_id": claim_doc_id,
        }


@super_component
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
      "failed" (both fail)

    Inputs:
        claim: StoredClaim object with claim metadata
        connection_id: Database connection identifier
        is_notes: String flag for notes processing

    Outputs:
        result: Final processing result with status and success flags
    """

    def __init__(self) -> None:
        """Initialize the single claim processor pipeline."""
        self.pipeline = AsyncPipeline()

        # ====================================================================
        # INPUT/OUTPUT MAPPINGS: Disable auto-detection for manual control
        # ====================================================================
        self.input_mapping = {}
        self.output_mapping = {}

        # ====================================================================
        # STAGE 1: Master Schema Generation
        # ====================================================================
        self.pipeline.add_component("master_schema_processor", MasterSchemaProcessor())

        # ====================================================================
        # STAGE 2: Master Schema Result Validation
        # ====================================================================
        self.pipeline.add_component(
            "master_schema_validator", MasterSchemaResultValidator()
        )

        # Wire: master_schema_processor → master_schema_validator
        # MasterSchemaProcessor exposes terminal outputs: save_result,
        # ts_four_months_ago
        self.pipeline.connect(
            "master_schema_processor.elastic_write_result",
            "master_schema_validator.save_result",
        )
        # Connect claim_id from master_schema_processor to master_schema_validator
        self.pipeline.connect(
            "master_schema_processor.claim_id",
            "master_schema_validator.claim_id",
        )

        # ====================================================================
        # STAGE 3: Elasticsearch Indexing Delay (Business Requirement)
        # ====================================================================
        # Wait 3 seconds for Elasticsearch to index master_schema before
        # querying it in single claim processing
        self.pipeline.add_component("es_indexing_delay", ElasticsearchIndexingDelay())

        # Wire: master_schema_validator → es_indexing_delay
        self.pipeline.connect(
            "master_schema_validator.claim_id", "es_indexing_delay.claim_id"
        )
        self.pipeline.connect(
            "master_schema_validator.org_id", "es_indexing_delay.org_id"
        )

        # ====================================================================
        # STAGE 4: Process Single Claim
        # ====================================================================
        self.pipeline.add_component(
            "process_single_claim", ProcessSingleClaimPipeline()
        )

        # Wire: es_indexing_delay → process_single_claim
        self.pipeline.connect(
            "es_indexing_delay.claim_id", "process_single_claim.claim_id"
        )
        self.pipeline.connect(
            "es_indexing_delay.org_id", "process_single_claim.organization_id"
        )

        # ====================================================================
        # STAGE 5: Claim Notes Push (conditional)
        # ====================================================================
        self.pipeline.add_component("claim_notes_pusher", ClaimNotesPusherNode())

        # Wire: process_single_claim.frontend_output → claim_notes_pusher.claim_data
        # (frontend_output IS the claim_data - no intermediate extraction needed)
        self.pipeline.connect(
            "process_single_claim.frontend_output", "claim_notes_pusher.claim_data"
        )
        # Use master_schema_validator for claim_id and org_id since
        # master_schema_processor doesn't have org_id
        self.pipeline.connect(
            "master_schema_validator.claim_id", "claim_notes_pusher.claim_id"
        )
        self.pipeline.connect(
            "master_schema_validator.org_id", "claim_notes_pusher.org_id"
        )
        # Connect master_schema_json from master_schema_processor for additional context
        self.pipeline.connect(
            "master_schema_processor.master_schema_json",
            "claim_notes_pusher.master_schema_json",
        )

        # ====================================================================
        # STAGE 6: Result Aggregation
        # ====================================================================
        self.pipeline.add_component(
            "result_aggregator", ClaimProcessingResultAggregator()
        )

        # Wire: validator + process_single_claim → result_aggregator
        self.pipeline.connect(
            "master_schema_validator.master_schema_success",
            "result_aggregator.master_schema_success",
        )
        self.pipeline.connect(
            "master_schema_validator.claim_id", "result_aggregator.claim_id"
        )
        self.pipeline.connect(
            "master_schema_validator.es_doc_id", "result_aggregator.es_doc_id"
        )
        # Connect process_single_claim.save_result directly to result_aggregator
        self.pipeline.connect(
            "process_single_claim.save_result", "result_aggregator.single_claim_result"
        )
        # CRITICAL: Connect claim_notes_pusher.result to result_aggregator
        # to ensure execution. Without this connection, Haystack optimizes
        # away stage 5 as a "dead end"
        self.pipeline.connect(
            "claim_notes_pusher.result", "result_aggregator.notes_push_result"
        )

        # ====================================================================
        # STAGE 7: Status Update
        # ====================================================================
        self.pipeline.add_component("status_updater", ClaimStatusUpdaterNode())

        # Wire: result_aggregator → status_updater
        self.pipeline.connect("result_aggregator.final_status", "status_updater.status")
        # Note: claim is passed as required_variable in run_async()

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
                    # Inputs for status_updater
                    "status_updater": {
                        "claim": claim,
                    },
                },
                # Force Haystack to include outputs from these intermediate components
                include_outputs_from={
                    "master_schema_processor",
                    "process_single_claim",
                    "claim_notes_pusher",
                    "result_aggregator",
                },
            )

            # Extract aggregated results
            aggregator_output = result.get("result_aggregator", {})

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
            logger.error(
                f"Pipeline execution failed for claim_id={claim_id}: {str(e)}",
                exc_info=True,
            )

            # Update status to failed on error
            try:
                status_updater = ClaimStatusUpdaterNode()
                await status_updater.run_async(claim=claim, status="failed")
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

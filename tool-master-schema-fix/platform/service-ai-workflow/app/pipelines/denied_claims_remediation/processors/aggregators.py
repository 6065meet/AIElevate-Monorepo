"""Aggregation components for denied-claims unified claim processing."""

from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


@component
class ClaimProcessingResultAggregator:
    """Aggregate master-schema and single-claim outcomes into final status."""

    @component.output_types(
        final_status=str,
        claim_id=str,
        master_schema_success=bool,
        single_claim_success=bool,
        es_doc_id=str,
        claim_doc_id=str,
        processing_result=dict,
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
        """Raise because this component only supports async execution."""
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
        processing_result=dict,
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
        """Aggregate intermediate pipeline outputs into the final claim status."""
        single_claim_success = False
        claim_doc_id = None

        if single_claim_result:
            result = single_claim_result.get("result")
            success = single_claim_result.get("success")
            if result in ("created", "updated") or success is True:
                single_claim_success = True
            claim_doc_id = single_claim_result.get("doc_id")

        if master_schema_success and single_claim_success:
            final_status = "completed"
        elif master_schema_success:
            final_status = "partial"
        else:
            final_status = "failed"

        processing_result = {
            "final_status": final_status,
            "master_schema_success": master_schema_success,
            "single_claim_success": single_claim_success,
            "single_claim_result": single_claim_result,
            "notes_push_result": notes_push_result,
            "es_doc_id": es_doc_id,
            "claim_doc_id": claim_doc_id,
        }

        logger.info(
            f"Final status for claim_id={claim_id}: {final_status} "
            f"(master={master_schema_success}, single={single_claim_success})"
        )
        logger.debug(f"Processing result for claim_id={claim_id}: {processing_result}")

        return {
            "final_status": final_status,
            "claim_id": claim_id,
            "master_schema_success": master_schema_success,
            "single_claim_success": single_claim_success,
            "es_doc_id": es_doc_id,
            "claim_doc_id": claim_doc_id,
            "processing_result": processing_result,
        }

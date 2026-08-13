"""Validation components for denied-claims unified claim processing."""

from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


@component
class MasterSchemaResultValidator:
    """Validate master-schema persistence before single-claim processing."""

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
        """Raise because this component only supports async execution."""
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
        """Validate the master-schema save result and expose pipeline gating data."""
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

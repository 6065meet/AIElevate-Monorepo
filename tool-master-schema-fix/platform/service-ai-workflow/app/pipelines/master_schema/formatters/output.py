"""Terminal output formatter for the master schema pipeline."""

from typing import Any

from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


@component
class OutputFormatterNode:
    """Format final output with claim object and Elasticsearch write result."""

    @component.output_types(claim_id=str, elastic_write_result=dict[str, Any])
    async def run(
        self, claim_object: dict, elastic_write_result: dict
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(claim_id=str, elastic_write_result=dict[str, Any])
    async def run_async(
        self, claim_object: dict, elastic_write_result: dict
    ) -> dict[str, Any]:
        """Format final output with claim object and Elasticsearch write result.

        Args:
            claim_object: The enriched claim object.
            elastic_write_result: Result of the Elasticsearch write operation.

        Returns:
            Dictionary containing both the claim object and Elasticsearch result.

        """
        logger.info("Formatting final output")

        logger.info("Final output formatted successfully")
        return {
            "claim_id": claim_object.get("claim", "").get("claimIdNumber", ""),
            "elastic_write_result": elastic_write_result,
        }

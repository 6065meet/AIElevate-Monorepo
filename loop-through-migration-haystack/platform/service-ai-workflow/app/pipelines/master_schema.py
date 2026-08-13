"""Master Schema pipeline for generating complete claim master schema documents.

This module provides a wrapper around the MasterSchemaProcessor to generate
master schema documents that combine:
- Financial data (837/835 claim structure)
- Clinical data (DAP, Physical Exam, HOPI, Orders)
- Frontend data (original 837 reconstruction, patient encounter)

The generated master schema is persisted to Elasticsearch.
"""

# Note: Directory uses hyphen (master-schema) but Python import requires
# valid identifier
# Using importlib to handle the hyphenated directory name
import importlib
import logging
from typing import Any

from haystack import tracing
from haystack.tracing.logging_tracer import LoggingTracer
from library_ai_logging.logging_config import setup_logging

_master_schema_module = importlib.import_module(
    "app.components.processors.master-schema.master_schema"
)
MasterSchemaProcessor = _master_schema_module.MasterSchemaProcessor

logger = setup_logging("service-ai-workflow")


class MasterSchemaPipeline:
    """Pipeline wrapper for master schema generation.

    This class wraps the MasterSchemaProcessor super_component and provides
    a clean interface for the API endpoint to invoke.
    """

    def __init__(self, *, enable_tracing: bool = False) -> None:
        """Initialize the master schema pipeline.

        Args:
            enable_tracing: Whether to enable Haystack tracing for debugging.

        """
        if enable_tracing:
            self._setup_tracing()

        self.processor = MasterSchemaProcessor()

    def _setup_tracing(self) -> None:
        """Enable Haystack tracing for pipeline debugging."""
        logging.getLogger("haystack").setLevel(logging.DEBUG)
        tracing.tracer.is_content_tracing_enabled = True  # type: ignore
        tracing.enable_tracing(
            LoggingTracer(
                tags_color_strings={  # type: ignore
                    "haystack.component.input": "\x1b[1;31m",  # Red for inputs
                    "haystack.component.name": "\x1b[1;34m",  # Blue for component names
                }
            )
        )

    async def run(
        self,
        claim_id: str,
        trans_id: str,
        connection_id: str,
        org_id: str,
    ) -> dict[str, Any]:
        """Run the master schema generation pipeline.

        Executes the complete 9-stage pipeline:
        1. Encounter & Person Retrieval
        2. Parallel Financial Data Queries
        3. Claim Object Formation
        4. Diagnosis Code Enrichment
        5. Encounter Timestamp Retrieval
        6. Parallel Clinical/Frontend Data Queries
        7. Original 837 Reconstruction
        8. Final JSON Assembly
        9. Elasticsearch Persistence

        Args:
            claim_id: Claim identifier for retrieval.
            trans_id: Transaction identifier for remittance (835) data.
            connection_id: MCP database connection identifier.
            org_id: Organization ID for multi-tenant isolation.

        Returns:
            Dictionary containing pipeline results with keys:
                - elasticsearch_pusher: Contains save_result with ES document info

        Raises:
            RuntimeError: If any stage of the pipeline fails.

        """
        logger.info(
            f"Starting master schema pipeline: claim_id={claim_id}, "
            f"trans_id={trans_id}, org_id={org_id}"
        )

        try:
            result = await self.processor.run_async(
                claim_id=claim_id,
                trans_id=trans_id,
                connection_id=connection_id,
                org_id=org_id,
            )

            logger.info(
                f"Master schema pipeline completed successfully: claim_id={claim_id}"
            )

            return result

        except Exception as e:
            logger.error(
                f"Master schema pipeline failed: claim_id={claim_id}, error={e}"
            )
            raise RuntimeError(f"Master schema pipeline failed: {e}") from e

"""Clinical note metadata retrieval node."""

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component
from app.pipelines.clinical_notes import (
    PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY,
)
from app.services.feature_flag_service import feature_flag_service
from app.utils.source_aware_retriever import SourceAwareRetrieverNode
from app.utils.source_lookup_cache import SourceLookupCache

logger = setup_logging()


@component
class ClinicalNoteMetadataRetrieverNode(SourceAwareRetrieverNode):
    """Retrieve clinical image metadata from schema-driven query definitions.

    Queries the patient_images table for all records associated with the
    given encounter ID.
    Inputs:
        enc_id: Encounter identifier.
        connection_id: Database connection identifier for SQL access.
    Outputs:
        image_records: List of metadata dicts
        (enc_id, image_id, create_timestamp, image_filepath, …).
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialise with an optional data service client."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(image_records=list[dict[str, Any]])
    def run(
        self,
        enc_id: str,
        connection_id: str,
        org_id: str | None = None,
        claim_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Sync wrapper — only async execution is supported."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(image_records=list[dict[str, Any]])
    async def run_async(
        self,
        enc_id: str,
        connection_id: str,
        org_id: str | None = None,
        claim_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Query patient_images for all image metadata records (async).

        Args:
            enc_id: Encounter ID to filter on.
            connection_id: SQL connection identifier.
            org_id: Organization identifier for source connection resolution.
            claim_id: Claim identifier for EHRs that expose claim-note metadata.
            source_cache: Optional per-run source lookup cache.

        Returns:
            Dict with ``image_records`` list.  Empty list on error or when the
            feature flag is disabled.

        """
        # Feature Flag Check
        if not await feature_flag_service.is_enabled(
            PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY, default=False
        ):
            logger.debug(
                f"Feature flag {PROCESS_SINGLE_CLAIM_ENHANCED_FLAG_KEY} disabled "
                "- skipping metadata retrieval",
                extra={"enc_id": enc_id},
            )
            return {"image_records": []}

        if not enc_id:
            logger.warning("ClinicalNoteMetadataRetrieverNode: enc_id is empty")
            return {"image_records": []}

        # Check if the encounter exists in dbo.patient
        try:
            rows = await self.query_from_source(
                schema_path="misc.clinical_note_exists",
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                enc_id=enc_id,
                claim_id=claim_id,
            )
            if not rows:
                logger.warning(
                    f"Encounter {enc_id} does not exist in dbo.patient. "
                    "Skipping clinical notes retrieval.",
                    extra={"enc_id": enc_id, "connection_id": connection_id},
                )
                return {"image_records": []}
        except Exception as exc:
            logger.error(
                f"Failed to verify in dbo.patient table for enc_id={enc_id}: {exc}",
                extra={"enc_id": enc_id, "connection_id": connection_id},
                exc_info=True,
            )

            return {"image_records": []}

        logger.info(
            f"Retrieving clinical image metadata for enc_id={enc_id}",
            extra={"enc_id": enc_id, "connection_id": connection_id},
        )
        try:
            rows = await self.query_from_source(
                schema_path="misc.clinical_note_metadata",
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                enc_id=enc_id,
                claim_id=claim_id,
            )
            logger.info(
                f"Retrieved {len(rows)} image records for enc_id={enc_id}",
                extra={"enc_id": enc_id, "record_count": len(rows)},
            )
            return {"image_records": rows}
        except Exception as exc:
            logger.error(
                f"Clinical note metadata retrieval failed for enc_id={enc_id}: {exc}",
                extra={"enc_id": enc_id, "connection_id": connection_id},
                exc_info=True,
            )
            # Return empty list to avoid breaking the broader pipeline
            return {"image_records": []}

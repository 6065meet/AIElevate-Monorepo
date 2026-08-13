"""Frontend encounter retrieval gateway node for master schema."""

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component
from app.utils.source_aware_retriever import SourceAwareRetrieverNode
from app.utils.source_lookup_cache import SourceLookupCache

logger = setup_logging()


@component
class HOPIRetrieverNode(SourceAwareRetrieverNode):
    """Node to retrieve HOPI records from schema metadata.

    Queries for HOPI records for a patient up to the encounter date.
    """

    schema_path = "clinical.historical.hopi"

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the HOPI retriever node."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(hopi_data=list[dict[str, Any]])
    def run(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
        org_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(hopi_data=list[dict[str, Any]])
    async def run_async(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
        org_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Query hopi_ex_ for history of present illness records.

        Args:
            person_id: Person ID from Stage 1 encounter retrieval.
            encounter_timestamp: Encounter timestamp from Stage 5.
            connection_id: Database connection identifier.
            org_id: Organization identifier for source connection resolution.
            source_cache: Optional per-run source lookup cache.

        Returns:
            Dictionary with 'hopi_data' containing HOPI records.

        """
        logger.info(f"Retrieving HOPI history for person_id={person_id}")
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                person_id=person_id,
                encounter_timestamp=encounter_timestamp,
            )

            logger.info(f"Retrieved HOPI history: {len(rows)} record(s)")

            return {"hopi_data": rows}

        except Exception as e:
            logger.error(f"HOPI retrieval failed: {e}")
            raise RuntimeError(
                f"HOPI retrieval failed for person_id={person_id}: {e}"
            ) from e


@component
class FrontendEncounterRetrieverNode(SourceAwareRetrieverNode):
    """Node to retrieve patient encounter data for frontend display.

    Queries schema-driven patient encounter metadata for the UI.
    """

    schema_path = "misc.patient_encounter"

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the frontend encounter retriever node."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(frontend_encounter_data=list[dict[str, Any]])
    def run(
        self,
        enc_id: str,
        connection_id: str,
        org_id: str | None = None,
        claim_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(frontend_encounter_data=list[dict[str, Any]])
    async def run_async(
        self,
        enc_id: str,
        connection_id: str,
        org_id: str | None = None,
        claim_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Query patient_encounter for frontend display data.

        Args:
            enc_id: Encounter ID from Stage 1 encounter retrieval.
            connection_id: Database connection identifier.
            org_id: Organization identifier for source connection resolution.
            claim_id: Claim identifier for EHRs that expose claim-backed context.
            source_cache: Optional per-run source lookup cache.

        Returns:
            Dictionary with 'frontend_encounter_data' containing encounter records.

        """
        logger.info(f"Retrieving frontend encounter data for enc_id={enc_id}")
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                enc_id=enc_id,
                claim_id=claim_id,
            )

            logger.info(f"Retrieved frontend encounter data: {len(rows)} record(s)")

            return {"frontend_encounter_data": rows}

        except Exception as e:
            logger.error(f"Frontend encounter retrieval failed: {e}")
            raise RuntimeError(
                f"Frontend encounter retrieval failed for enc_id={enc_id}: {e}"
            ) from e


# ============================================================================
# Stage 9: Elasticsearch Persistence
# ============================================================================

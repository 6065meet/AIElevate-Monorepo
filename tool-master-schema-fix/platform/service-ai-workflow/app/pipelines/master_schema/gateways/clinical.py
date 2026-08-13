"""Clinical history retrieval gateway nodes for master schema."""

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component
from app.utils.source_aware_retriever import SourceAwareRetrieverNode
from app.utils.source_lookup_cache import SourceLookupCache

logger = setup_logging()


@component
class EncounterTimestampRetrieverNode(SourceAwareRetrieverNode):
    """Node to retrieve encounter timestamp from schema metadata.

    Queries for the most recent create_timestamp for a given encounter ID
    to establish the temporal context for clinical data queries.
    """

    schema_path = "misc.encounter_timestamp"

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the encounter timestamp retriever node."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(timestamp_data=list[dict[str, Any]])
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

    @component.output_types(timestamp_data=list[dict[str, Any]])
    async def run_async(
        self,
        enc_id: str,
        connection_id: str,
        org_id: str | None = None,
        claim_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Query patient_encounter for create_timestamp.

        Args:
            enc_id: Encounter ID from Stage 1 encounter retrieval.
            connection_id: Database connection identifier.
            org_id: Organization identifier for source connection resolution.
            claim_id: Claim identifier for EHRs that expose claim-level dates.
            source_cache: Optional per-run source lookup cache.

        Returns:
            Dictionary with 'timestamp_data' containing the encounter timestamp.

        """
        logger.info(f"Retrieving encounter timestamp for enc_id={enc_id}")
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                enc_id=enc_id,
                claim_id=claim_id,
            )

            logger.info(f"Retrieved encounter timestamp: {len(rows)} record(s)")

            return {"timestamp_data": rows}

        except Exception as e:
            error_msg = f"Encounter timestamp retrieval failed for enc_id={enc_id}: {e}"
            logger.error(error_msg)
            raise RuntimeError(error_msg) from e


# ============================================================================
# Stage 6: Parallel Clinical Data Queries
# ============================================================================


@component
class PhysicalExamRetrieverNode(SourceAwareRetrieverNode):
    """Node to retrieve physical exam history from schema metadata.

    Queries for physical exam findings for a patient up to the encounter date,
    excluding negative results and null findings.
    """

    schema_path = "clinical.historical.physical_exam_history"

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the physical exam retriever node."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(physical_exam_data=list[dict[str, Any]])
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

    @component.output_types(physical_exam_data=list[dict[str, Any]])
    async def run_async(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
        org_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Query PhysExamExtPop_ for physical exam findings.

        Args:
            person_id: Person ID from Stage 1 encounter retrieval.
            encounter_timestamp: Encounter timestamp from Stage 5.
            connection_id: Database connection identifier.
            org_id: Organization identifier for source connection resolution.
            source_cache: Optional per-run source lookup cache.

        Returns:
            Dictionary with 'physical_exam_data' containing exam records.

        """
        logger.info(f"Retrieving physical exam history for person_id={person_id}")
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                person_id=person_id,
                encounter_timestamp=encounter_timestamp,
            )

            logger.info(f"Retrieved physical exam history: {len(rows)} record(s)")

            return {"physical_exam_data": rows}

        except Exception as e:
            logger.error(f"Physical exam retrieval failed: {e}")
            raise RuntimeError(
                f"Physical exam retrieval failed for person_id={person_id}: {e}"
            ) from e


@component
class DAPRetrieverNode(SourceAwareRetrieverNode):
    """Node to retrieve DAP history from schema metadata.

    Queries for DAP records for a patient up to the encounter date.
    """

    schema_path = "clinical.historical.dap"

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the DAP retriever node."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(dap_data=list[dict[str, Any]])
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

    @component.output_types(dap_data=list[dict[str, Any]])
    async def run_async(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
        org_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Query CARD_DAP_ for diagnosis/assessment/plan records.

        Args:
            person_id: Person ID from Stage 1 encounter retrieval.
            encounter_timestamp: Encounter timestamp from Stage 5.
            connection_id: Database connection identifier.
            org_id: Organization identifier for source connection resolution.
            source_cache: Optional per-run source lookup cache.

        Returns:
            Dictionary with 'dap_data' containing DAP records.

        """
        logger.info(f"Retrieving DAP history for person_id={person_id}")
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                person_id=person_id,
                encounter_timestamp=encounter_timestamp,
            )

            logger.info(f"Retrieved DAP history: {len(rows)} record(s)")

            return {"dap_data": rows}

        except Exception as e:
            logger.error(f"DAP retrieval failed: {e}")
            raise RuntimeError(
                f"DAP retrieval failed for person_id={person_id}: {e}"
            ) from e


@component
class OrdersRetrieverNode(SourceAwareRetrieverNode):
    """Node to retrieve order history from schema metadata.

    Queries for order records for a patient up to the encounter date.
    """

    schema_path = "clinical.historical.orders"

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the orders retriever node."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(orders_data=list[dict[str, Any]])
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

    @component.output_types(orders_data=list[dict[str, Any]])
    async def run_async(
        self,
        person_id: str,
        encounter_timestamp: str,
        connection_id: str,
        org_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Query order_ for order history records.

        Args:
            person_id: Person ID from Stage 1 encounter retrieval.
            encounter_timestamp: Encounter timestamp from Stage 5.
            connection_id: Database connection identifier.
            org_id: Organization identifier for source connection resolution.
            source_cache: Optional per-run source lookup cache.

        Returns:
            Dictionary with 'orders_data' containing order records.

        """
        logger.info(f"Retrieving order history for person_id={person_id}")
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                person_id=person_id,
                encounter_timestamp=encounter_timestamp,
            )

            logger.info(f"Retrieved order history: {len(rows)} record(s)")

            return {"orders_data": rows}

        except Exception as e:
            logger.error(f"Orders retrieval failed: {e}")
            raise RuntimeError(
                f"Orders retrieval failed for person_id={person_id}: {e}"
            ) from e

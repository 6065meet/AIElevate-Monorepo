"""Claim loop retrieval gateway nodes for master schema."""

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component
from app.utils.source_aware_retriever import SourceAwareRetrieverNode
from app.utils.source_lookup_cache import SourceLookupCache

logger = setup_logging()


@component
class Loop2300And2000ARetrieverNode(SourceAwareRetrieverNode):
    """Node to retrieve claim-level data from schema metadata.

    Executes the configured query with LEFT JOINs and subquery aggregations:
    - claims table (40+ fields including diagnosis codes, providers, facility info)
    - patient_encounter for enc_nbr
    - claim_detail aggregation for total_line_charges and extra_narrative_data
    """

    schema_path = "misc.loop_2300_2000a"

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the loop 2300/2000A retriever node."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(loop_2300_2000a=list[dict])
    def run(
        self,
        claim_id: str,
        connection_id: str,
        org_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(loop_2300_2000a=list[dict])
    async def run_async(
        self,
        claim_id: str,
        connection_id: str,
        org_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Retrieve claim-level loop data including diagnosis codes and providers.

        Args:
            claim_id: Claim identifier
            connection_id: Database connection identifier
            org_id: Organization identifier for source connection resolution
            source_cache: Optional per-run source lookup cache

        Returns:
            Dictionary containing loop_2300_2000a as list of records with 40+ fields

        """
        logger.info(f"Retrieving loop 2300/2000A data for claim_id={claim_id}")
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                claim_id=claim_id,
            )

            logger.info(
                f"Retrieved {len(rows)} loop 2300/2000A record(s) with joined data"
            )

            return {"loop_2300_2000a": rows}

        except Exception as e:
            logger.error(f"Failed to retrieve loop 2300/2000A data: {e}")
            raise RuntimeError(
                f"Loop 2300/2000A retrieval failed for claim_id={claim_id}: {e}"
            ) from e


@component
class Loop2000BRetrieverNode(SourceAwareRetrieverNode):
    """Node to retrieve subscriber/patient information via schema metadata.

    Joins claims with person_payer and payer_mstr for complete subscriber data.
    """

    schema_path = "misc.loop_2000b"

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the loop 2000B retriever node."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(loop_2000b=list[dict])
    def run(
        self,
        claim_id: str,
        connection_id: str,
        org_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(loop_2000b=list[dict])
    async def run_async(
        self,
        claim_id: str,
        connection_id: str,
        org_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Retrieve subscriber/patient demographic and payer information.

        Args:
            claim_id: Claim identifier
            connection_id: Database connection identifier
            org_id: Organization identifier for source connection resolution
            source_cache: Optional per-run source lookup cache

        Returns:
            Dictionary containing loop_2000b as list of records with joined payer data

        """
        logger.info(f"Retrieving loop 2000B data for claim_id={claim_id}")
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                claim_id=claim_id,
            )

            logger.info(f"Retrieved {len(rows)} loop 2000B record(s) with joined data")

            return {"loop_2000b": rows}

        except Exception as e:
            logger.error(f"Failed to retrieve loop 2000B data: {e}")
            raise RuntimeError(
                f"Loop 2000B retrieval failed for claim_id={claim_id}: {e}"
            ) from e


@component
class Loop2400RetrieverNode(SourceAwareRetrieverNode):
    """Node to retrieve service line detail data via schema metadata.

    Joins claim_detail with claim_charges and service_item_mstr for complete
    service line information including procedure descriptions.
    """

    schema_path = "misc.loop_2400"

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the loop 2400 retriever node."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(loop_2400=list[dict])
    def run(
        self,
        claim_id: str,
        connection_id: str,
        org_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(loop_2400=list[dict])
    async def run_async(
        self,
        claim_id: str,
        connection_id: str,
        org_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Retrieve service line detail data with procedure descriptions.

        Args:
            claim_id: Claim identifier
            connection_id: Database connection identifier
            org_id: Organization identifier for source connection resolution
            source_cache: Optional per-run source lookup cache

        Returns:
            Dictionary containing loop_2400 as list of records ordered by sequence

        """
        logger.info(f"Retrieving loop 2400 data for claim_id={claim_id}")
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                claim_id=claim_id,
            )

            logger.info(f"Retrieved {len(rows)} loop 2400 records with joined data")

            return {"loop_2400": rows}

        except Exception as e:
            logger.error(f"Failed to retrieve loop 2400 data: {e}")
            raise RuntimeError(
                f"Loop 2400 retrieval failed for claim_id={claim_id}: {e}"
            ) from e

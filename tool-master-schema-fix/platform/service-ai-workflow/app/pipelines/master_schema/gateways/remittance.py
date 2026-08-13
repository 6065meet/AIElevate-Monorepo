"""Financial remittance retrieval gateway nodes for master schema."""

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component
from app.utils.source_aware_retriever import SourceAwareRetrieverNode
from app.utils.source_lookup_cache import SourceLookupCache

logger = setup_logging()


@component
class TransDetailRetrieverNode(SourceAwareRetrieverNode):
    """Node to retrieve transaction detail records via schema metadata."""

    schema_path = "misc.trans_detail"

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the transaction detail retriever node."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(trans_detail=list[dict])
    def run(
        self,
        trans_id: str | None,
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

    @component.output_types(trans_detail=list[dict])
    async def run_async(
        self,
        trans_id: str | None,
        connection_id: str,
        org_id: str | None = None,
        claim_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Retrieve transaction detail records from database.

        Args:
            trans_id: Transaction identifier
            connection_id: Database connection identifier
            org_id: Organization identifier for source connection resolution
            claim_id: Claim identifier for EHRs that expose claim-level transactions
            source_cache: Optional per-run source lookup cache

        Returns:
            Dictionary containing trans_detail as list of records

        """
        logger.info(
            "Retrieving transaction details for trans_id=%s, claim_id=%s",
            trans_id,
            claim_id,
        )
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                trans_id=trans_id,
                claim_id=claim_id,
            )

            logger.info(f"Retrieved {len(rows)} transaction detail records")

            return {"trans_detail": rows}

        except Exception as e:
            logger.error(f"Failed to retrieve transaction details: {e}")
            raise RuntimeError(
                "Transaction detail retrieval failed for "
                f"trans_id={trans_id}, claim_id={claim_id}: {e}"
            ) from e


@component
class AdjustmentsRetrieverNode(SourceAwareRetrieverNode):
    """Node to retrieve claim adjustments via schema metadata."""

    schema_path = "misc.adjustments"

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the adjustments retriever node."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(adjustments=list[dict])
    def run(
        self,
        trans_id: str | None,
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

    @component.output_types(adjustments=list[dict])
    async def run_async(
        self,
        trans_id: str | None,
        connection_id: str,
        org_id: str | None = None,
        claim_id: str | None = None,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Retrieve claim adjustments and join with reason code descriptions.

        Args:
            trans_id: Transaction identifier
            connection_id: Database connection identifier
            org_id: Organization identifier for source connection resolution
            claim_id: Claim identifier for EHRs that expose claim-level transactions
            source_cache: Optional per-run source lookup cache

        Returns:
            Dictionary containing adjustments as list of records with descriptions

        """
        logger.info(
            "Retrieving adjustments for trans_id=%s, claim_id=%s",
            trans_id,
            claim_id,
        )
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                trans_id=trans_id,
                claim_id=claim_id,
            )

            logger.info(f"Retrieved {len(rows)} adjustment records with descriptions")

            return {"adjustments": rows}

        except Exception as e:
            logger.error(f"Failed to retrieve adjustments: {e}")
            raise RuntimeError(
                f"Adjustments retrieval failed for trans_id={trans_id}, "
                f"claim_id={claim_id}: {e}"
            ) from e

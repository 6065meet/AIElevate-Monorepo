"""Encounter retrieval gateway nodes for master schema."""

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component
from app.utils.source_aware_retriever import SourceAwareRetrieverNode
from app.utils.source_lookup_cache import SourceLookupCache

logger = setup_logging()


@component
class EncounterRetrieverNode(SourceAwareRetrieverNode):
    """Node to retrieve encounter bootstrap data from schema metadata."""

    schema_path = "misc.encounter_bootstrap"

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the encounter retriever node."""
        SourceAwareRetrieverNode.__init__(self, data_client=data_client)

    @component.output_types(person_id=str, enc_id=str)
    def run(
        self,
        claim_id: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(person_id=str, enc_id=str)
    async def run_async(
        self,
        claim_id: str,
        connection_id: str,
        org_id: str,
        source_cache: SourceLookupCache | None = None,
    ) -> dict[str, Any]:
        """Retrieve encounter and person_id from claims database via SQL.

        Args:
            claim_id: The claim identifier to query
            connection_id: Database connection identifier
            org_id: Organization identifier for multi-tenant isolation
            source_cache: Optional per-run source lookup cache

        Returns:
            Dictionary containing:
                - person_id: The person identifier from the claim
                - enc_id: The encounter identifier from the claim

        """
        logger.info(
            f"Retrieving encounter data for claim_id={claim_id}, org_id={org_id}"
        )
        try:
            rows = await self.query_from_source(
                connection_id=connection_id,
                org_id=org_id,
                source_cache=source_cache,
                claim_id=claim_id,
            )

            if not rows:
                raise ValueError(
                    f"No encounter found for claim_id={claim_id}, org_id={org_id}"
                )

            data = rows[0]

            logger.info(
                f"Retrieved encounter: person_id={data.get('person_id')}, "
                f"enc_id={data.get('enc_id')}"
            )

            return {
                "person_id": str(data.get("person_id", "")),
                "enc_id": str(data.get("enc_id", "")),
            }

        except Exception as e:
            logger.error(
                f"Failed to retrieve encounter data for claim_id={claim_id}: {e}"
            )
            raise RuntimeError(
                f"Encounter retrieval failed for claim_id={claim_id}: {e}"
            ) from e

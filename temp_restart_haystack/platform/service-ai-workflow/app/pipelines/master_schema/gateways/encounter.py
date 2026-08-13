"""Encounter retrieval gateway nodes for master schema."""

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


@component
class EncounterRetrieverNode:
    """Node to retrieve encounter and person_id from claims database via SQL."""

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the encounter retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(person_id=str, enc_id=str)
    def run(self, claim_id: str, connection_id: str, org_id: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(person_id=str, enc_id=str)
    async def run_async(
        self, claim_id: str, connection_id: str, org_id: str
    ) -> dict[str, Any]:
        """Retrieve encounter and person_id from claims database via SQL.

        Args:
            claim_id: The claim identifier to query
            connection_id: Database connection identifier
            org_id: Organization identifier for multi-tenant isolation

        Returns:
            Dictionary containing:
                - person_id: The person identifier from the claim
                - enc_id: The encounter identifier from the claim

        """
        logger.info(
            f"Retrieving encounter data for claim_id={claim_id}, org_id={org_id}"
        )
        try:
            sql = (
                f"SELECT person_id, enc_id FROM dbo.claims "
                f"WHERE claim_id = '{claim_id}'"
            )

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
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

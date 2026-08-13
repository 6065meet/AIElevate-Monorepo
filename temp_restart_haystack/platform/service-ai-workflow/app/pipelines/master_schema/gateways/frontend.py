"""Frontend encounter retrieval gateway node for master schema."""

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


@component
class HOPIRetrieverNode:
    """Node to retrieve HOPI (History of Present Illness) from hopi_ex_ table via SQL.

    Queries for HOPI records for a patient up to the encounter date.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the HOPI retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(hopi_data=list[dict[str, Any]])
    def run(
        self, person_id: str, encounter_timestamp: str, connection_id: str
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
    ) -> dict[str, Any]:
        """Query hopi_ex_ for history of present illness records.

        Args:
            person_id: Person ID from Stage 1 encounter retrieval.
            encounter_timestamp: Encounter timestamp from Stage 5.
            connection_id: Database connection identifier.

        Returns:
            Dictionary with 'hopi_data' containing HOPI records.

        """
        logger.info(f"Retrieving HOPI history for person_id={person_id}")
        try:
            sql = f"""
                SELECT
                    create_timestamp,
                    txt_chief_complaint AS ChiefComplaint,
                    txt_note AS Note
                FROM dbo.[hopi_ex_]
                WHERE person_id = '{person_id}'
                    AND create_timestamp <= CAST('{encounter_timestamp}' AS DATETIME2)
                    AND create_timestamp > CAST('2016-01-01 00:00:00' AS DATETIME2)
                ORDER BY create_timestamp DESC
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved HOPI history: {len(rows)} record(s)")

            return {"hopi_data": rows}

        except Exception as e:
            logger.error(f"HOPI retrieval failed: {e}")
            raise RuntimeError(
                f"HOPI retrieval failed for person_id={person_id}: {e}"
            ) from e


@component
class FrontendEncounterRetrieverNode:
    """Node to retrieve patient encounter data for frontend display via SQL.

    Queries patient_encounter table for encounter details needed by the UI.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the frontend encounter retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(frontend_encounter_data=list[dict[str, Any]])
    def run(self, enc_id: str, connection_id: str) -> dict[str, Any]:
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
    ) -> dict[str, Any]:
        """Query patient_encounter for frontend display data.

        Args:
            enc_id: Encounter ID from Stage 1 encounter retrieval.
            connection_id: Database connection identifier.

        Returns:
            Dictionary with 'frontend_encounter_data' containing encounter records.

        """
        logger.info(f"Retrieving frontend encounter data for enc_id={enc_id}")
        try:
            sql = f"""
                SELECT
                    checkin_datetime,
                    checkout_datetime,
                    enc_nbr,
                    practice_id,
                    person_id
                FROM dbo.patient_encounter
                WHERE enc_id = '{enc_id}'
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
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

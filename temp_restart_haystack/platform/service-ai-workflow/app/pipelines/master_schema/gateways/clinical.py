"""Clinical history retrieval gateway nodes for master schema."""

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


@component
class EncounterTimestampRetrieverNode:
    """Node to retrieve encounter timestamp from patient_encounter table via SQL.

    Queries for the most recent create_timestamp for a given encounter ID
    to establish the temporal context for clinical data queries.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the encounter timestamp retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(timestamp_data=list[dict[str, Any]])
    def run(self, enc_id: str, connection_id: str) -> dict[str, Any]:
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
    ) -> dict[str, Any]:
        """Query patient_encounter for create_timestamp.

        Args:
            enc_id: Encounter ID from Stage 1 encounter retrieval.
            connection_id: Database connection identifier.

        Returns:
            Dictionary with 'timestamp_data' containing the encounter timestamp.

        """
        logger.info(f"Retrieving encounter timestamp for enc_id={enc_id}")
        try:
            sql = f"""
                SELECT TOP 1 create_timestamp
                FROM dbo.patient_encounter
                WHERE enc_id = '{enc_id}'
                ORDER BY create_timestamp DESC
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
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
class PhysicalExamRetrieverNode:
    """Node to retrieve physical exam history from PhysExamExtPop_ table via SQL.

    Queries for physical exam findings for a patient up to the encounter date,
    excluding negative results and null findings.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the physical exam retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(physical_exam_data=list[dict[str, Any]])
    def run(
        self, person_id: str, encounter_timestamp: str, connection_id: str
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
    ) -> dict[str, Any]:
        """Query PhysExamExtPop_ for physical exam findings.

        Args:
            person_id: Person ID from Stage 1 encounter retrieval.
            encounter_timestamp: Encounter timestamp from Stage 5.
            connection_id: Database connection identifier.

        Returns:
            Dictionary with 'physical_exam_data' containing exam records.

        """
        logger.info(f"Retrieving physical exam history for person_id={person_id}")
        try:
            sql = f"""
                SELECT
                    create_timestamp,
                    ExamFindings,
                    ExamResult,
                    ExamName
                FROM dbo.[PhysExamExtPop_]
                WHERE person_id = '{person_id}'
                    AND create_timestamp <= CAST('{encounter_timestamp}' AS DATETIME2)
                    AND create_timestamp > CAST('2016-01-01 00:00:00' AS DATETIME2)
                    AND ExamResult != 'Neg'
                    AND ExamFindings IS NOT NULL
                ORDER BY create_timestamp DESC
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved physical exam history: {len(rows)} record(s)")

            return {"physical_exam_data": rows}

        except Exception as e:
            logger.error(f"Physical exam retrieval failed: {e}")
            raise RuntimeError(
                f"Physical exam retrieval failed for person_id={person_id}: {e}"
            ) from e


@component
class DAPRetrieverNode:
    """Node to retrieve DAP (Diagnosis/Assessment/Plan) history from CARD_DAP_ table.

    Queries for DAP records for a patient up to the encounter date via SQL.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the DAP retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(dap_data=list[dict[str, Any]])
    def run(
        self, person_id: str, encounter_timestamp: str, connection_id: str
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
    ) -> dict[str, Any]:
        """Query CARD_DAP_ for diagnosis/assessment/plan records.

        Args:
            person_id: Person ID from Stage 1 encounter retrieval.
            encounter_timestamp: Encounter timestamp from Stage 5.
            connection_id: Database connection identifier.

        Returns:
            Dictionary with 'dap_data' containing DAP records.

        """
        logger.info(f"Retrieving DAP history for person_id={person_id}")
        try:
            sql = f"""
                SELECT
                    enc_id,
                    DAP,
                    Description,
                    diagnosis_code_id,
                    PriorityDisplay,
                    DiagnosisPriority,
                    EncounterDate,
                    create_timestamp
                FROM dbo.[CARD_DAP_]
                WHERE person_id = '{person_id}'
                    AND create_timestamp <= CAST('{encounter_timestamp}' AS DATETIME2)
                    AND create_timestamp > CAST('2016-01-01 00:00:00' AS DATETIME2)
            """
            logger.info(f"Executing DAP SQL: {sql}")

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved DAP history: {len(rows)} record(s)")

            return {"dap_data": rows}

        except Exception as e:
            logger.error(f"DAP retrieval failed: {e}")
            raise RuntimeError(
                f"DAP retrieval failed for person_id={person_id}: {e}"
            ) from e


@component
class OrdersRetrieverNode:
    """Node to retrieve order history from order_ table via SQL.

    Queries for order records for a patient up to the encounter date.
    """

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the orders retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(orders_data=list[dict[str, Any]])
    def run(
        self, person_id: str, encounter_timestamp: str, connection_id: str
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
    ) -> dict[str, Any]:
        """Query order_ for order history records.

        Args:
            person_id: Person ID from Stage 1 encounter retrieval.
            encounter_timestamp: Encounter timestamp from Stage 5.
            connection_id: Database connection identifier.

        Returns:
            Dictionary with 'orders_data' containing order records.

        """
        logger.info(f"Retrieving order history for person_id={person_id}")
        try:
            sql = f"""
                SELECT
                    create_timestamp,
                    actClass,
                    actComments,
                    actDescription,
                    actDiagnosis,
                    actDiagnosisCode,
                    actStatus,
                    actText,
                    actTextDisplay,
                    obsValue,
                    actSubClass
                FROM dbo.[order_]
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
            logger.info(f"Retrieved order history: {len(rows)} record(s)")

            return {"orders_data": rows}

        except Exception as e:
            logger.error(f"Orders retrieval failed: {e}")
            raise RuntimeError(
                f"Orders retrieval failed for person_id={person_id}: {e}"
            ) from e

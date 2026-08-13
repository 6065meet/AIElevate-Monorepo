"""Financial remittance retrieval gateway nodes for master schema."""

from typing import Any

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.observability import described_component as component

logger = setup_logging()


@component
class TransDetailRetrieverNode:
    """Node to retrieve transaction detail records via SQL."""

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the transaction detail retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(trans_detail=list[dict])
    def run(self, trans_id: str, connection_id: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(trans_detail=list[dict])
    async def run_async(self, trans_id: str, connection_id: str) -> dict[str, Any]:
        """Retrieve transaction detail records from database.

        Args:
            trans_id: Transaction identifier
            connection_id: Database connection identifier

        Returns:
            Dictionary containing trans_detail as list of records

        """
        logger.info(f"Retrieving transaction details for trans_id={trans_id}")
        try:
            sql = f"SELECT * FROM dbo.trans_detail WHERE trans_id = '{trans_id}'"

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved {len(rows)} transaction detail records")

            return {"trans_detail": rows}

        except Exception as e:
            logger.error(f"Failed to retrieve transaction details: {e}")
            raise RuntimeError(
                f"Transaction detail retrieval failed for trans_id={trans_id}: {e}"
            ) from e


@component
class AdjustmentsRetrieverNode:
    """Node to retrieve claim adjustments and join with reason codes via SQL."""

    def __init__(self, data_client: DataServiceClient | None = None) -> None:
        """Initialize the adjustments retriever node."""
        self.data_client = data_client or DataServiceClient()

    @component.output_types(adjustments=list[dict])
    def run(self, trans_id: str, connection_id: str) -> dict[str, Any]:
        """Sync wrapper for run_async."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(adjustments=list[dict])
    async def run_async(self, trans_id: str, connection_id: str) -> dict[str, Any]:
        """Retrieve claim adjustments and join with reason code descriptions.

        Args:
            trans_id: Transaction identifier
            connection_id: Database connection identifier

        Returns:
            Dictionary containing adjustments as list of records with descriptions

        """
        logger.info(f"Retrieving adjustments for trans_id={trans_id}")
        try:
            sql = f"""
                SELECT
                    cta.*,
                    rcm.description
                FROM dbo.claim_trans_adjustments cta
                LEFT JOIN (
                    SELECT
                        reazon_code,
                        library_id,
                        description,
                        ROW_NUMBER() OVER (
                            PARTITION BY reazon_code, library_id
                            ORDER BY modify_timestamp DESC
                        ) AS rn
                    FROM dbo.reason_code_mstr
                ) rcm ON rcm.reazon_code = cta.group_code
                         + CAST(cta.reason_code AS varchar(10))
                      AND rcm.library_id = '2AAEE60D-DA9F-4A24-8572-7BCEC26D9500'
                      AND rcm.rn = 1
                WHERE cta.trans_id = '{trans_id}'
            """

            result = await self.data_client.execute_sql(
                connection_id=connection_id,
                sql=sql,
            )

            rows = result.get("rows", [])
            logger.info(f"Retrieved {len(rows)} adjustment records with descriptions")

            return {"adjustments": rows}

        except Exception as e:
            logger.error(f"Failed to retrieve adjustments: {e}")
            raise RuntimeError(
                f"Adjustments retrieval failed for trans_id={trans_id}: {e}"
            ) from e

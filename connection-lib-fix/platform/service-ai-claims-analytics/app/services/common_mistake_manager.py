"""Manages Creation of Common Mistake Response."""

from datetime import datetime, timezone

import pandas as pd
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.models.common_mistakes import (
    CommonMistakesParams,
    CommonMistakesResponse,
    Mistake,
)

logger = setup_logging("service-ai-claims-analytics")


class CommonMistakeManager:
    """Manages the creation and filtering of common mistakes in claims processing."""

    def __init__(self):
        """Initialize the CommonMistakeManager class.

        Sets up the necessary configurations for data access, including
        the index name and data URL from application settings.
        """
        self.index = "mistakes_index"
        self.data = DataServiceClient(
            base_url=settings.DATA_SERVICE_URL,
            service_name="service-ai-claims-analytics",
        )

    def _filter_common_mistakes(
        self, docs, params: CommonMistakesParams
    ) -> pd.DataFrame:
        """Filter common mistakes based on provided parameters."""
        try:
            df = pd.DataFrame(docs)
            if params.mistake_category:
                df = df[df["mistake_category"] == params.mistake_category]
            if params.mistake_description:
                df = df[df["mistake_description"] == params.mistake_description]
            if params.occurrence_count is not None:
                df = df[df["occurrence_count"] == params.occurrence_count]
            if params.example_claim_id:
                df = df[df["example_claim_id"] == params.example_claim_id]

            # Use default order_by if not provided or None
            order_by = params.order_by or "occurrence_count"
            if not df.empty and order_by in df.columns:
                ascending_order = params.order == "asc"
                df = df.sort_values(by=order_by, ascending=ascending_order)
            else:
                logger.warning(
                    "Sorting skipped. Reason: %s",
                    "DataFrame is empty" if df.empty else f"Column {order_by} missing",
                )

            # Apply pagination with defaults if values are None
            offset = params.offset if params.offset is not None else 0
            limit = params.limit if params.limit is not None else 10
            df = df.iloc[offset : offset + limit]
            return df
        except Exception as e:
            logger.error(f"Error filtering common mistakes, error: {str(e)}")
            raise

    def create_common_mistakes_response(
        self, df: pd.DataFrame
    ) -> CommonMistakesResponse:
        """Create a structured response from filtered mistake data.

        Args:
            df: DataFrame containing the filtered mistake records.

        Returns:
            CommonMistakesResponse: Object with formatted mistake data and timestamp.

        """
        mistakes = [
            Mistake(
                mistake_category=row["mistake_category"],
                mistake_description=row["mistake_description"],
                occurrence_count=row["occurrence_count"],
                example_claim_id=row["example_claim_id"],
            )
            for _, row in df.iterrows()
        ]

        current_time = (
            datetime.now(timezone.utc)
            .isoformat(timespec="seconds")
            .replace("+00:00", "Z")
        )

        response = CommonMistakesResponse(
            common_mistakes=mistakes, last_updated=current_time
        )
        return response

    async def get_common_mistakes(
        self, params: CommonMistakesParams
    ) -> CommonMistakesResponse:
        """Get common mistakes based on provided filters.

        This method fetches all relevant documents, applies filtering based on
        the parameters, and returns a formatted response.

        Args:
            params: Parameters object with filtering criteria.

        Returns:
            CommonMistakesResponse: Object containing filtered mistake data.

        """
        logger.info("Fetching common mistakes")
        raw_response = await self.data.get_all_docs(self.index, 1000)
        
        if isinstance(raw_response, dict) and 'docs' in raw_response:
            raw_docs = raw_response['docs']
        else:
            raw_docs = raw_response

        docs = []
        for doc in raw_docs:
            if '_source' in doc:
                docs.append(doc['_source'])
            else:
                docs.append(doc)

        mistakes_df = self._filter_common_mistakes(docs, params=params)
        mistakes_response = self.create_common_mistakes_response(mistakes_df)
        return mistakes_response
"""Manages Creation of Statistics."""

from datetime import datetime, timezone

import pandas as pd
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.core.utils import get_documents, get_documents_list
from app.models.statistics import StatisticsResponse

# Set up structured logger
logger = setup_logging("service-ai-claims-analytics")


class StatisticsManager:
    """Manages creation and retrieval of claims processing statistics."""

    def __init__(self):
        """Initialize the StatisticsManager class with data service configuration."""
        self.data_service_url = settings.DATA_SERVICE_URL
        self.index_name = "claim_results"
        logger.info(
            f"Initialized StatisticsManager, data_service_url: {self.data_service_url},\
            index_name: {self.index_name}"
        )

    def _get_statistics_helper(self, docs):
        """Process document data to calculate claims statistics.

        Args:
            docs (list): List of document property dictionaries

        Returns:
            dict: Dictionary containing calculated statistics

        """
        logger.info(f"Calculating statistics, document_count: {len(docs)}")

        try:
            df = pd.DataFrame(docs)
            denied_claims = len(df[df["was_denied"] == True])  # noqa: E712
            ai_predictions = df["837_analysis"].count()
            denied_claims_fixed = df["resolved_837"].count()
            coding_denied_claims = df["denial_code_carc"].count()

            stats = {
                "denied_claims": int(denied_claims),
                "ai_predictions": int(ai_predictions),
                "denied_claims_fixed": int(denied_claims_fixed),
                "coding_denied_claims": int(coding_denied_claims),
            }

            logger.info("Statistics calculated successfully")

            return stats

        except Exception as e:
            logger.error(f"Error calculating statistics, error: {str(e)}")
            raise

    async def get_statistics(self):
        """Retrieve and process claims statistics.

        Fetches documents from the data service, processes them, and returns
        formatted statistics.

        Returns:
            StatisticsResponse: Object containing all calculated statistics

        """
        logger.info("Started fetching statistics")

        try:
            doc_list = await get_documents_list(index_name=self.index_name)
            docs = await get_documents(doc_list, index_name=self.index_name)
            stats = self._get_statistics_helper(docs)

            current_time = (
                datetime.now(timezone.utc)
                .isoformat(timespec="seconds")
                .replace("+00:00", "Z")
            )

            response = StatisticsResponse(
                denied_claims=stats.get("denied_claims", 0),
                coding_denied_claims=stats.get("coding_denied_claims", 0),
                denied_claims_fixed=stats.get("denied_claims_fixed", 0),
                denied_claims_resubmitted=0,
                ai_predictions=stats.get("ai_predictions", 0),
                last_updated=current_time,
            )

            logger.info("Successfully generated statistics response")

            return response

        except Exception as e:
            logger.error(f"Error generating statistics, error: {str(e)}")
            raise

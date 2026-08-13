"""Manages Creation of Statistics."""

from datetime import datetime, timezone

import pandas as pd
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.models.statistics import StatisticsResponse

# Set up structured logger
logger = setup_logging("service-ai-claims-analytics")


class StatisticsManager:
    """Manages creation and retrieval of claims processing statistics."""

    def __init__(self):
        """Initialize the StatisticsManager class with data service configuration."""
        self.data = DataServiceClient(
            base_url=settings.DATA_SERVICE_URL,
            service_name="service-ai-claims-analytics",
        )
        self.index_name = "claim_results"
        logger.info(
            f"Initialized StatisticsManager, index_name: {self.index_name}"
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
            raw_response = await self.data.get_all_docs(self.index_name, 10000)
            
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
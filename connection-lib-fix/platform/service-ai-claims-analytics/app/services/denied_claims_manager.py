"""Manages Creation of Denied Claims Data."""

import json
from datetime import datetime, timezone

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.core.utils import calculate_denied_metrics

logger = setup_logging("service-ai-claims-analytics")


class DeniedClaimsManager:
    """Manages Creation of Denied Claims Statistics from Elastic Data Service."""

    def __init__(self):
        """Initialize the Denied Claims Manager."""
        self.data = DataServiceClient(
            base_url=settings.DATA_SERVICE_URL,
            service_name="service-ai-claims-analytics",
        )
        self.index_name = "claim_results"

    def _get_iso_timestamp(self):
        """Generate ISO 8601 UTC timestamp with Z suffix."""
        return (
            datetime.now(timezone.utc)
            .isoformat(timespec="seconds")
            .replace("+00:00", "Z")
        )

    async def get_denied_claims(self):
        """Generate comprehensive denied claims report."""
        logger.info(json.dumps({"message": "Fetching denied claims statistics"}))

        metrics = {
            "denied_claims": 0,
            "denied_claims_fixed": 0,
            "denied_claims_resubmitted": 0,
            "total_revenue_recovered": 0.0,
            "last_updated": self._get_iso_timestamp(),
        }

        try:
            raw_response = await self.data.get_all_docs(self.index_name, 10000)
            
            if isinstance(raw_response, dict) and 'docs' in raw_response:
                documents = raw_response['docs']
            else:
                documents = raw_response

            for doc in documents:
                source = doc.get('_source', doc)

                was_denied = source.get("was_denied", False)
                resolved_837 = source.get("resolved_837", "")
                revenue_recovered = source.get("revenue_recovered", 0.0)

                (
                    denied_inc,
                    resubmitted_inc,
                    fixed_inc,
                    revenue_inc,
                ) = calculate_denied_metrics(
                    was_denied, resolved_837, revenue_recovered
                )

                metrics["denied_claims"] += denied_inc
                metrics["denied_claims_resubmitted"] += resubmitted_inc
                metrics["denied_claims_fixed"] += fixed_inc
                metrics["total_revenue_recovered"] += revenue_inc

            return metrics

        except Exception as e:
            logger.error(f"Report generation failed: {str(e)}")
            raise RuntimeError("Failed to process claims data") from e
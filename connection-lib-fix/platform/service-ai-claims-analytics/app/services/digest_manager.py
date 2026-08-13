"""Manages Creation of Digests."""

import json
from datetime import datetime, timezone

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.core.utils import calculate_denied_metrics

logger = setup_logging("service-ai-claims-analytics")


class DigestManager:
    """Manages Creation of Digests."""

    def __init__(self):
        """Digest Manager constructor ."""
        self.data = DataServiceClient(
            base_url=settings.DATA_SERVICE_URL,
            service_name="service-ai-claims-analytics",
        )
        self.index_name = "claim_results"

    def _get_iso_timestamp(self):
        """Generate properly formatted UTC timestamp with Z suffix."""
        return (
            datetime.now(timezone.utc)
            .isoformat(timespec="seconds")
            .replace("+00:00", "Z")
        )

    async def get_digest(self):
        """Fetch and transform data into the required digest format."""
        logger.info(json.dumps({"message": "Generating digest from Elastic data"}))

        try:
            raw_response = await self.data.get_all_docs(self.index_name, 10000)
            
            if isinstance(raw_response, dict) and 'docs' in raw_response:
                documents = raw_response['docs']
            else:
                documents = raw_response

            denied_claims = 0
            denied_claims_fixed = 0
            resolved_837_count = 0
            common_mistakes = 0
            unique_record_ids = set()

            for doc in documents:
                source = doc.get('_source', doc)

                if record_id := source.get("record_id"):
                    unique_record_ids.add(record_id)

                was_denied = source.get("was_denied", False)
                resolved_837 = source.get("resolved_837", False)

                (
                    denied_inc,
                    resubmitted_inc,
                    fixed_inc,
                    _,
                ) = calculate_denied_metrics(was_denied, resolved_837)

                denied_claims += denied_inc
                resolved_837_count += resubmitted_inc
                denied_claims_fixed += fixed_inc

                analysis = source.get("837_analysis", "").lower()
                common_mistakes += analysis.count("error")

            return {
                "revenue_kpis": {
                    "cost_to_collection": 12.5,
                    "revenue_collection_rate": 87.2,
                    "accounts_receivable": 500000,
                },
                "claim_statistics": {
                    "denied_claims": denied_claims,
                    "denied_claims_fixed": denied_claims_fixed,
                    "denied_claims_resubmitted": resolved_837_count,
                },
                "platform_performance": {
                    "ai_predictions": len(unique_record_ids),
                    "common_mistakes_detected": common_mistakes,
                },
                "last_updated": self._get_iso_timestamp(),
            }

        except Exception as e:
            logger.error(f"Failed to generate digest: {str(e)}")
            raise Exception("Failed to process digest data") from e
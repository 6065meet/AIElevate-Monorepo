"""Manages Creation of Denied Claims Data."""

import json
from datetime import datetime, timezone

import httpx
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.core.utils import calculate_denied_metrics

logger = setup_logging("service-ai-claims-analytics")


class DeniedClaimsManager:
    """Manages Creation of Denied Claims Statistics from Elastic Data Service."""

    def __init__(self):
        """Initialize the Denied Claims Manager."""
        self.data_service_url = settings.DATA_SERVICE_URL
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
            async with httpx.AsyncClient(timeout=30.0) as client:
                list_url = (
                    f"{self.data_service_url}/api/v1/data/indices/"
                    f"{self.index_name}/docs"
                )
                response = await client.get(list_url)
                response.raise_for_status()
                documents = response.json().get("docs", [])

                for doc in documents:
                    doc_id = doc.get("id")
                    if not doc_id:
                        continue

                    try:
                        detail_url = (
                            f"{self.data_service_url}/api/v1/data/indices/{self.index_name}/docs/"
                            f"{doc_id}"
                        )
                        detail_response = await client.get(detail_url)
                        detail_response.raise_for_status()
                        source = detail_response.json().get("properties", {})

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
                    except Exception as e:
                        logger.error(f"Error processing {doc_id}: {str(e)}")

                return metrics

        except Exception as e:
            logger.error(f"Report generation failed: {str(e)}")
            raise RuntimeError("Failed to process claims data") from e

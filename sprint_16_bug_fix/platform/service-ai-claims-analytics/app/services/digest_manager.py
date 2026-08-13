"""Manages Creation of Digests."""

import json
from datetime import datetime, timezone

import httpx
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.core.utils import calculate_denied_metrics

logger = setup_logging("service-ai-claims-analytics")


class DigestManager:
    """Manages Creation of Digests."""

    def __init__(self):
        """Digest Manager constructor ."""
        self.data_service_url = settings.DATA_SERVICE_URL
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
            async with httpx.AsyncClient(timeout=30.0) as client:
                list_url = (
                    f"{self.data_service_url}/api/v1/data/indices/"
                    f"{self.index_name}/docs"
                )
                list_response = await client.get(list_url)
                list_response.raise_for_status()
                documents = list_response.json().get("docs", [])

                denied_claims = 0
                denied_claims_fixed = 0
                resolved_837_count = 0
                common_mistakes = 0
                unique_record_ids = set()

                for doc in documents:
                    try:
                        doc_id = doc["id"]
                        detail_url = (
                            f"{self.data_service_url}/api/v1/data/indices/"
                            f"{self.index_name}/docs/{doc_id}"
                        )
                        detail_response = await client.get(detail_url)
                        detail_response.raise_for_status()

                        source = detail_response.json().get("properties", {})

                        if record_id := source.get("record_id"):
                            unique_record_ids.add(record_id)

                        # Use shared helper function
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

                    except Exception as doc_error:
                        logger.error(
                            f"Error processing document {doc_id}: {str(doc_error)}"
                        )
                        continue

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

        except httpx.HTTPStatusError as e:
            logger.error(
                f"Data service error: {e.response.status_code} - {e.response.text}"
            )
            raise Exception(f"Data service unavailable: {e.response.text}") from e
        except Exception as e:
            logger.error(f"Failed to generate digest: {str(e)}")
            raise Exception("Failed to process digest data") from e

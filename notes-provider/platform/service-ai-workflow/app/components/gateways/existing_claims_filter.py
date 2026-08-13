# app/components/gateways/existing_claims_filter.py
"""Filter out claims that already exist in Elasticsearch."""

from typing import Any

from haystack import component
from library_ai_data_client.data_service_client import (
    DataServiceClient,
    DataServiceUnavailable,
)
from library_ai_logging.logging_config import setup_logging

from app.models.denied_claims import DeniedClaim

logger = setup_logging()


@component
class ExistingClaimsFilterNode:
    """Filter out claims that already exist in Elasticsearch."""

    def __init__(self, data_client: DataServiceClient = None):
        """Initialize the filter with a data service client."""
        # Set timeout for Elasticsearch queries (30 seconds)
        if data_client:
            self.data_client = data_client
        else:
            self.data_client = DataServiceClient(timeout=30)
        self.index = "haystack_claim_processing"

    @component.output_types(filtered_claims=list[DeniedClaim])
    async def run(self, claims: list[DeniedClaim], org_id: str) -> dict[str, Any]:
        """Filter out claims that already exist for this org."""
        if not claims:
            return {"filtered_claims": []}

        logger.info(f"Checking {len(claims)} claims against existing index")

        # Get all existing claim_ids for this org from Elasticsearch
        try:
            query = {
                "_source": ["claim_id"],
                "query": {"bool": {"must": [{"term": {"org_id.keyword": org_id}}]}},
                "size": 10000,
            }

            result = await self.data_client.search_docs(
                index=self.index, query_body=query
            )

            existing_ids = {
                hit["_source"]["claim_id"]
                for hit in result.get("hits", {}).get("hits", [])
                if hit.get("_source", {}).get("claim_id")
            }

            # Filter claims
            filtered_claims = [
                claim for claim in claims if claim.claim_id not in existing_ids
            ]

            logger.info(
                f"Filtered to {len(filtered_claims)} new claims "
                f"(removed {len(claims) - len(filtered_claims)} duplicates)"
            )

            return {"filtered_claims": filtered_claims}

        except DataServiceUnavailable as e:
            # Handle case where index doesn't exist (first run)
            error_msg = str(e).lower()
            if "404" in error_msg or "not found" in error_msg:
                logger.warning(
                    f"Index '{self.index}' not found, treating all claims as new"
                )
                # Return all claims as filtered (no existing claims)
                return {"filtered_claims": claims}
            else:
                logger.error(f"Data service unavailable: {e}")
                raise
        except Exception as e:
            logger.error(f"Failed to check existing claims: {e}")
            raise

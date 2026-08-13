# app/components/gateways/all_unprocessed_claims_retriever.py
"""Retrieve unprocessed claims from Elasticsearch with pagination."""

from typing import Any

from haystack import component
from library_ai_data_client.data_service_client import (
    DataServiceClient,
    DataServiceUnavailable,
)
from library_ai_logging.logging_config import setup_logging

from app.models.denied_claims import StoredClaim

logger = setup_logging()


@component
class AllUnprocessedClaimsRetrieverNode:
    """Retrieve unprocessed claims from Elasticsearch with pagination support."""

    def __init__(self, data_client: DataServiceClient = None):
        """Initialize the retriever with a data service client."""
        # Set timeout for Elasticsearch queries (30 seconds)
        if data_client:
            self.data_client = data_client
        else:
            self.data_client = DataServiceClient(timeout=30)
        self.index = "haystack_claim_processing"

    @component.output_types(claims=list[StoredClaim], has_more=bool, total_count=int)
    async def run(
        self, org_id: str, batch_size: int = 100, offset: int = 0
    ) -> dict[str, Any]:
        """Retrieve unprocessed claims for processing with pagination.

        Retrieves claims with status "not_started" or "error_processing"
        using pagination for efficient memory usage.

        Args:
            org_id: Organization ID
            batch_size: Number of claims to retrieve per page
            offset: Starting position for pagination (0-indexed)

        Returns:
            Dictionary with:
                - claims: List of StoredClaim objects for this page
                - has_more: Whether more pages exist
                - total_count: Total number of unprocessed claims

        """
        try:
            # Query for all unprocessed claims with pagination
            query = {
                "size": batch_size,
                "from": offset,
                "query": {
                    "bool": {
                        "filter": [
                            {
                                "terms": {
                                    "status.keyword": [
                                        "not_started",
                                        "error_processing",
                                    ]
                                }
                            },
                            {"term": {"org_id.keyword": org_id}},
                        ]
                    }
                },
                "sort": [{"claim_create_timestamp": {"order": "asc"}}],
            }

            result = await self.data_client.search_docs(
                index=self.index, query_body=query
            )

            # Get total count
            total_count = result.get("hits", {}).get("total", {}).get("value", 0)

            # Parse the response into StoredClaim objects
            page_claims = []
            for hit in result.get("hits", {}).get("hits", []):
                try:
                    claim_data = hit["_source"]
                    claim = StoredClaim(**claim_data)

                    claim.es_doc_id = hit["_id"]

                    page_claims.append(claim)
                except (KeyError, ValueError) as e:
                    logger.warning(f"Skipping malformed claim: {e}")
                    continue

            # Determine if more pages exist
            has_more = (offset + batch_size) < total_count

            logger.info(
                f"Retrieved {len(page_claims)} claims from offset {offset}, "
                f"total_count={total_count}, has_more={has_more}"
            )

            return {
                "claims": page_claims,
                "has_more": has_more,
                "total_count": total_count,
            }

        except DataServiceUnavailable as e:
            # Handle case where index doesn't exist or is empty
            error_msg = str(e).lower()
            if "404" in error_msg or "not found" in error_msg:
                logger.info("Index not found or empty, no claims to process")
                return {"claims": [], "has_more": False, "total_count": 0}
            else:
                logger.error(f"Data service unavailable: {e}")
                raise
        except Exception as e:
            logger.error(f"Failed to retrieve unprocessed claims: {e}")
            raise

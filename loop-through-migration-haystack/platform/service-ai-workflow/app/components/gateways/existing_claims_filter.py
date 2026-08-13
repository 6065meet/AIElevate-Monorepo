# app/components/gateways/existing_claims_filter.py
"""Filter out claims that already exist in Elasticsearch."""

from typing import List
from haystack import component

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging
from app.models.denied_claims import DeniedClaim

logger = setup_logging()


@component
class ExistingClaimsFilterNode:
    """Filter out claims that already exist in Elasticsearch."""
    
    def __init__(self, data_client: DataServiceClient = None):
        self.data_client = data_client or DataServiceClient()
        self.index = "haystack_claim_processing"
    
    @component.output_types(filtered_claims=List[DeniedClaim])
    async def run_async(
        self,
        claims: List[DeniedClaim],
        org_id: str
    ) -> dict:
        """Filter out claims that already exist for this org."""
        if not claims:
            return {"filtered_claims": []}
        
        logger.info(f"Checking {len(claims)} claims against existing index")
        
        # Get all existing claim_ids for this org from Elasticsearch
        try:
            query = {
                "_source": ["claim_id"],
                "query": {
                    "bool": {
                        "must": [
                            {"term": {"org_id.keyword": org_id}}
                        ]
                    }
                },
                "size": 10000
            }
            
            result = await self.data_client.search_docs(
                index=self.index,
                query_body=query
            )
            
            existing_ids = {
                hit["_source"]["claim_id"]
                for hit in result.get("hits", {}).get("hits", [])
                if hit.get("_source", {}).get("claim_id")
            }
            
            # Filter claims
            filtered_claims = [
                claim for claim in claims
                if claim.claim_id not in existing_ids
            ]
            
            logger.info(f"Filtered to {len(filtered_claims)} new claims "
                       f"(removed {len(claims) - len(filtered_claims)} duplicates)")
            
            return {"filtered_claims": filtered_claims}
            
        except Exception as e:
            logger.error(f"Failed to check existing claims: {e}")
            raise
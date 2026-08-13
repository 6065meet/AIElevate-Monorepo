# app/components/gateways/claims_to_elasticsearch.py
"""Store claims in Elasticsearch with 'not_started' status."""

from datetime import datetime
from typing import List
from haystack import component

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging
from app.models.denied_claims import DeniedClaim, StoredClaim

logger = setup_logging()


@component
class ClaimsToElasticsearchNode:
    """Store claims in Elasticsearch with 'not_started' status."""
    
    def __init__(self, data_client: DataServiceClient = None):
        self.data_client = data_client or DataServiceClient()
        self.index = "haystack_claim_processing"
    
    @component.output_types(stored_claims=List[StoredClaim])
    async def run_async(
        self,
        claims: List[DeniedClaim]
    ) -> dict:
        """Store claims in Elasticsearch."""
        if not claims:
            logger.info("No claims to store in Elasticsearch")
            return {"stored_claims": []}
        
        logger.info(f"Storing {len(claims)} claims in Elasticsearch")
        
        try:
            # Prepare bulk operations
            operations = []
            stored_claims = []
            
            for claim in claims:
                # Convert DeniedClaim to StoredClaim
                stored_claim = StoredClaim(
                    **claim.model_dump(),
                    status="not_started",
                    stored_at=datetime.now()
                )
                
                operations.append({"index": {}})
                operations.append(stored_claim.model_dump())
                stored_claims.append(stored_claim)
            
            # Perform bulk operation
            result = await self.data_client.bulk_docs(
                index=self.index,
                operations=operations
            )
            
            # Extract successfully indexed documents
            if result.get("items"):
                for i, item in enumerate(result["items"]):
                    if i < len(stored_claims):
                        stored_claims[i].doc_id = item.get("index", {}).get("_id")
            
            success_count = len([
                item for item in result.get("items", [])
                if item.get("index", {}).get("status") in [200, 201]
            ])
            
            logger.info(f"Successfully stored {success_count}/{len(claims)} claims in Elasticsearch")
            
            return {"stored_claims": stored_claims}
            
        except Exception as e:
            logger.error(f"Failed to store claims in Elasticsearch: {e}")
            raise
# app/components/gateways/claim_status_updater.py
"""Update claim status in Elasticsearch."""

from datetime import datetime
from typing import Optional
from haystack import component

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging
from app.models.denied_claims import StoredClaim

logger = setup_logging()


@component
class ClaimStatusUpdaterNode:
    """Update claim status in Elasticsearch."""
    
    def __init__(self, data_client: DataServiceClient = None):
        self.data_client = data_client or DataServiceClient()
        self.index = "haystack_claim_processing"
    
    @component.output_types(success=bool)
    async def run_async(
        self,
        claim: StoredClaim,
        status: str,
        result: Optional[dict] = None,
        error: Optional[str] = None
    ) -> dict:
        """Update a single claim's status in Elasticsearch."""
        
        if not claim.doc_id:
            logger.warning(f"Claim {claim.claim_id} has no document ID, cannot update")
            return {"success": False}
        
        try:
            update_data = {
                "doc": {
                    "status": status,
                    "processed_at": datetime.now().isoformat()
                }
            }
            
            if result:
                update_data["doc"]["processing_result"] = result
            
            if error:
                update_data["doc"]["error"] = error
            
            result = await self.data_client.update_document(
                index=self.index,
                doc_id=claim.doc_id,
                update_body=update_data
            )
            
            success = result.get("result") in ["updated", "noop"]
            if success:
                logger.info(f"Updated claim {claim.claim_id} to status '{status}'")
            else:
                logger.warning(f"Failed to update claim {claim.claim_id}")
            
            return {"success": success}
            
        except Exception as e:
            logger.error(f"Failed to update claim status: {e}")
            return {"success": False}
# app/components/gateways/batch_claim_retriever.py
"""Retrieve a batch of 'not_started' claims from Elasticsearch."""

from typing import List
from haystack import component

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging
from app.models.denied_claims import StoredClaim

logger = setup_logging()


@component
class BatchClaimRetrieverNode:
    """Retrieve a batch of 'not_started' claims from Elasticsearch."""
    
    def __init__(self, data_client: DataServiceClient = None):
        self.data_client = data_client or DataServiceClient()
        self.index = "haystack_claim_processing"
        self.batch_size = 30  # Same as original Dify workflow
    
    @component.output_types(batch_claims=List[StoredClaim], remaining_count=int)
    async def run_async(
        self,
        org_id: str
    ) -> dict:
        """Retrieve a batch of 'not_started' claims for processing."""
        
        try:
            # Query for "not_started" claims for this org, sorted by timestamp
            query = {
                "size": self.batch_size,
                "query": {
                    "bool": {
                        "filter": [
                            {"term": {"status": "not_started"}},
                            {"term": {"org_id.keyword": org_id}}
                        ]
                    }
                },
                "sort": [
                    {
                        "claim_create_timestamp": {
                            "order": "asc"
                        }
                    }
                ]
            }
            
            result = await self.data_client.search_docs(
                index=self.index,
                query_body=query
            )
            
            # Parse the response into StoredClaim objects
            batch_claims = []
            for hit in result.get("hits", {}).get("hits", []):
                try:
                    claim_data = hit["_source"]
                    claim_data["doc_id"] = hit["_id"]
                    claim = StoredClaim(**claim_data)
                    batch_claims.append(claim)
                except (KeyError, ValueError) as e:
                    logger.warning(f"Skipping malformed claim: {e}")
                    continue
            
            # Count remaining "not_started" claims
            count_query = {
                "size": 0,
                "query": {
                    "bool": {
                        "must": [
                            {"term": {"status": "not_started"}},
                            {"term": {"org_id.keyword": org_id}}
                        ]
                    }
                }
            }
            
            count_result = await self.data_client.search_docs(
                index=self.index,
                query_body=count_query
            )
            
            remaining_count = count_result.get("hits", {}).get("total", {}).get("value", 0)
            
            logger.info(f"Retrieved batch of {len(batch_claims)} claims, {remaining_count} remaining")
            
            return {
                "batch_claims": batch_claims,
                "remaining_count": remaining_count
            }
            
        except Exception as e:
            logger.error(f"Failed to retrieve claim batch: {e}")
            raise
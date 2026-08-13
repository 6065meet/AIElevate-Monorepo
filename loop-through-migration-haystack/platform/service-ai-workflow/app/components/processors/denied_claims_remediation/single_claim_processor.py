# app/components/processors/denied_claims_remediation/single_claim_processor.py
"""SuperComponent that processes a single claim through master_schema + single_claim pipelines."""

import importlib
from typing import Any
from haystack import AsyncPipeline, super_component

from app.components.gateways.claim_status_updater import ClaimStatusUpdaterNode
from app.models.denied_claims import StoredClaim


@super_component
class SingleClaimProcessor:
    """SuperComponent that processes a single claim through master_schema + single_claim pipelines.
    
    This replicates the Dify iteration workflow pattern:
    1. Process claim through MasterSchemaPipeline
    2. Process claim through ProcessSingleClaimByLinePipeline
    3. Update Elasticsearch status
    """
    
    def __init__(self) -> None:
        """Initialize the single claim processor."""
        self.pipeline = AsyncPipeline()
        
        # Dynamically import the existing pipelines (they're already built)
        master_schema_module = importlib.import_module(
            "app.components.processors.master-schema.master_schema"
        )
        single_claim_module = importlib.import_module(
            "app.components.processors.process_single_claim.process_single_claim"
        )
        
        # Add the pipelines as components
        self.pipeline.add_component(
            "master_schema",
            master_schema_module.MasterSchemaProcessor()
        )
        self.pipeline.add_component(
            "single_claim",
            single_claim_module.ProcessSingleClaimPipeline()
        )
        
        # Add status updater
        self.pipeline.add_component(
            "status_updater",
            ClaimStatusUpdaterNode()
        )
        
        # Connect master_schema to single_claim
        # Note: We need to map outputs appropriately
        # This is simplified - you'll need to adjust based on actual component outputs
        
        # Connect final output to status updater
        self.pipeline.connect(
            "single_claim.result",
            "status_updater.result"
        )
    
    async def run_async(
        self,
        claim: StoredClaim,
        connection_id: str,
        is_notes: str = "false"
    ) -> dict[str, Any]:
        """Process a single claim through the complete remediation pipeline."""
        
        try:
            # First update status to "processing"
            status_updater = ClaimStatusUpdaterNode()
            await status_updater.run_async(
                claim=claim,
                status="processing"
            )
            
            # Run master schema pipeline
            master_schema_result = await self.pipeline.run_async({
                "master_schema": {
                    "claim_id": claim.claim_id,
                    "trans_id": claim.trans_id,
                    "connection_id": connection_id,
                    "org_id": claim.org_id,
                }
            })
            
            # Run single claim pipeline
            single_claim_result = await self.pipeline.run_async({
                "single_claim": {
                    "claim_id": claim.claim_id,
                    "organization_id": claim.org_id,
                }
            })
            
            # Update status to completed
            await status_updater.run_async(
                claim=claim,
                status="completed",
                result={
                    "master_schema": master_schema_result,
                    "single_claim": single_claim_result
                }
            )
            
            return {
                "claim_id": claim.claim_id,
                "status": "completed",
                "results": {
                    "master_schema": master_schema_result,
                    "single_claim": single_claim_result
                }
            }
            
        except Exception as e:
            # Update status to failed
            status_updater = ClaimStatusUpdaterNode()
            await status_updater.run_async(
                claim=claim,
                status="failed",
                error=str(e)
            )
            
            return {
                "claim_id": claim.claim_id,
                "status": "failed",
                "error": str(e)
            }
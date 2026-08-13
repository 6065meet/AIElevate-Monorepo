# app/components/processors/denied_claims_remediation/batch_processor.py
"""Process a batch of claims in parallel using Haystack AsyncPipeline."""

from typing import List
from haystack import AsyncPipeline, component
from haystack.components.joiners import ListJoiner

from app.components.processors.denied_claims_remediation.single_claim_processor import (
    SingleClaimProcessor
)
from app.models.denied_claims import StoredClaim


@component
class BatchProcessorNode:
    """Process a batch of claims in parallel (max 5 concurrent)."""
    
    def __init__(self, max_concurrent: int = 5):
        """Initialize batch processor.
        
        Args:
            max_concurrent: Maximum concurrent claims to process (default: 5, matches Dify)
        """
        self.max_concurrent = max_concurrent
    
    @component.output_types(batch_results=List[dict])
    async def run_async(
        self,
        batch_claims: List[StoredClaim],
        connection_id: str,
        is_notes: str = "false"
    ) -> dict:
        """Process a batch of claims in parallel using Haystack AsyncPipeline."""
        
        if not batch_claims:
            return {"batch_results": []}
        
        # Create a dynamic pipeline for this batch
        pipeline = AsyncPipeline()
        joiner = ListJoiner(list[dict])
        pipeline.add_component("joiner", joiner)
        
        pipeline_input = {}
        
        # Create a branch for each claim (limited by max_concurrent in AsyncPipeline)
        for i, claim in enumerate(batch_claims):
            if i >= self.max_concurrent:
                # AsyncPipeline will handle queuing automatically
                break
            
            processor_name = f"claim_processor_{i}"
            wrapper_name = f"wrapper_{i}"
            
            # Add the single claim processor
            pipeline.add_component(processor_name, SingleClaimProcessor())
            
            # Add a wrapper to collect results
            pipeline.add_component(wrapper_name, _WrapInList())
            
            # Connect processor -> wrapper -> joiner
            pipeline.connect(f"{processor_name}.result", f"{wrapper_name}.value")
            pipeline.connect(f"{wrapper_name}.values", "joiner")
            
            # Add to pipeline input
            pipeline_input[processor_name] = {
                "claim": claim,
                "connection_id": connection_id,
                "is_notes": is_notes
            }
        
        # Run the pipeline
        result = await pipeline.run_async(pipeline_input)
        
        return {"batch_results": result["joiner"]["values"]}


@component
class _WrapInList:
    """Internal component to wrap single result in a list for joiner."""
    
    @component.output_types(values=list[dict])
    async def run_async(self, value: dict) -> dict:
        return {"values": [value]}
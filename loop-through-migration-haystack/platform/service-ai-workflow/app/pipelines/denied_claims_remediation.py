# app/pipelines/denied_claims_remediation.py
"""Main denial claims remediation pipeline with batch-loop pattern."""

from typing import Optional
from haystack import Pipeline
from library_ai_logging.logging_config import setup_logging

from app.components.gateways.denied_claims_retriever import DeniedClaimsRetrieverNode
from app.components.gateways.existing_claims_filter import ExistingClaimsFilterNode
from app.components.gateways.claims_to_elasticsearch import ClaimsToElasticsearchNode
from app.components.gateways.batch_claim_retriever import BatchClaimRetrieverNode
from app.components.processors.denied_claims_remediation.batch_processor import (
    BatchProcessorNode
)

logger = setup_logging()


def build_denied_claims_remediation_pipeline() -> Pipeline:
    """Build and return the denied claims remediation pipeline.
    
    This pipeline follows the Dify batch-loop pattern:
    1. Retrieve denied claims from database
    2. Filter out existing claims in Elasticsearch
    3. Store new claims with "not_started" status
    4. Loop until no "not_started" claims remain:
        a. Get batch of "not_started" claims (max 30)
        b. Process batch in parallel (max 5 concurrent)
        c. Update status per claim as they complete
    """
    pipeline = Pipeline()
    
    # Initial retrieval and storage
    pipeline.add_component("claims_retriever", DeniedClaimsRetrieverNode())
    pipeline.add_component("existing_filter", ExistingClaimsFilterNode())
    pipeline.add_component("store_claims", ClaimsToElasticsearchNode())
    
    # Batch processing components (will be called in loop)
    pipeline.add_component("batch_retriever", BatchClaimRetrieverNode())
    pipeline.add_component("batch_processor", BatchProcessorNode())
    
    # Connect initial flow
    pipeline.connect("claims_retriever.claims", "existing_filter.claims")
    pipeline.connect("existing_filter.filtered_claims", "store_claims.claims")
    
    return pipeline


class DeniedClaimsRemediationPipeline:
    """Pipeline wrapper for denial claims remediation."""
    
    def __init__(self, *, enable_tracing: bool = False):
        """Initialize the pipeline.
        
        Args:
            enable_tracing: Whether to enable Haystack tracing for debugging
        """
        self.enable_tracing = enable_tracing
        
        if enable_tracing:
            self._setup_tracing()
    
    def _setup_tracing(self) -> None:
        """Enable Haystack tracing for pipeline debugging."""
        from haystack import tracing
        from haystack.tracing.logging_tracer import LoggingTracer
        
        import logging
        logging.getLogger("haystack").setLevel(logging.DEBUG)
        tracing.tracer.is_content_tracing_enabled = True
        tracing.enable_tracing(LoggingTracer())
    
    async def run(
        self,
        connection_id: str,
        org_id: str,
        run_by_timestamp: Optional[str] = None,
        is_notes: str = "false",
        max_batches: int = 100  # Safety limit to prevent infinite loops
    ) -> dict:
        """Run the complete denial claims remediation pipeline.
        
        Args:
            connection_id: Database connection identifier
            org_id: Organization ID for multi-tenant isolation
            run_by_timestamp: Optional timestamp to filter claims
            is_notes: Flag for notes processing
            max_batches: Maximum number of batches to process
            
        Returns:
            Simple acknowledgement (fire-and-forget)
        """
        logger.info(f"Starting denied claims remediation for org_id={org_id}")
        
        try:
            # Step 1: Build and run the initial pipeline
            pipeline = build_denied_claims_remediation_pipeline()
            
            # Retrieve and store initial claims
            initial_result = await pipeline.run(
                {
                    "claims_retriever": {
                        "connection_id": connection_id,
                        "org_id": org_id,
                        "run_by_timestamp": run_by_timestamp
                    },
                    "existing_filter": {
                        "org_id": org_id
                    }
                }
            )
            
            stored_claims = initial_result["store_claims"]["stored_claims"]
            logger.info(f"Stored {len(stored_claims)} new claims for processing")
            
            # Step 2: Process batches in a loop
            batch_count = 0
            while batch_count < max_batches:
                # Get next batch
                batch_result = await pipeline.run({
                    "batch_retriever": {
                        "org_id": org_id
                    }
                })
                
                batch_claims = batch_result["batch_retriever"]["batch_claims"]
                remaining_count = batch_result["batch_retriever"]["remaining_count"]
                
                if not batch_claims:
                    logger.info("No more claims to process")
                    break
                
                # Process the batch
                logger.info(f"Processing batch {batch_count + 1} with {len(batch_claims)} claims")
                
                batch_processing_result = await pipeline.run({
                    "batch_processor": {
                        "batch_claims": batch_claims,
                        "connection_id": connection_id,
                        "is_notes": is_notes
                    }
                })
                
                batch_results = batch_processing_result["batch_processor"]["batch_results"]
                
                # Log batch completion
                completed = sum(1 for r in batch_results if r.get("status") == "completed")
                failed = sum(1 for r in batch_results if r.get("status") == "failed")
                
                logger.info(f"Batch {batch_count + 1} completed: {completed} successful, {failed} failed")
                logger.info(f"Remaining claims: {remaining_count}")
                
                batch_count += 1
            
            if batch_count >= max_batches:
                logger.warning(f"Reached maximum batch limit of {max_batches}")
            
            logger.info(f"Denied claims remediation completed for org_id={org_id}")
            
            # Return simple acknowledgement (fire-and-forget)
            return {
                "status": "started",
                "message": "Denied claims remediation pipeline started successfully",
                "org_id": org_id,
                "initial_claims_stored": len(stored_claims),
                "batches_processed": batch_count
            }
            
        except Exception as e:
            logger.error(f"Denied claims remediation pipeline failed: {e}")
            raise RuntimeError(f"Pipeline failed: {e}") from e
# app/components/processors/denial_super_component.py
"""Denial processing supercomponent that fuses master_schema and single_claim_by_line workflows."""

import asyncio
from datetime import datetime
from typing import Any, Optional

from haystack import AsyncPipeline, super_component
from library_ai_logging.logging_config import setup_logging

from app.components.processors.denial_processing import (
    DeniedClaimsRetrieverNode,
    ExistingClaimsFilterNode,
    ClaimsToElasticsearchNode,
    ParallelClaimsProcessorNode,
    UpdateClaimsStatusNode,
    ClaimProcessorNode,
)
from app.core.config import settings

logger = setup_logging()


@super_component
class DenialProcessingSuperComponent:
    """SuperComponent that orchestrates the complete denial processing workflow.
    
    This supercomponent fuses two Dify workflows into one Haystack pipeline:
    1. Retrieves denied claims from database
    2. Filters out existing claims in Elasticsearch
    3. Stores new claims in Elasticsearch
    4. Processes each claim through:
       - Master Schema pipeline (financial/clinical data)
       - Single Claim By Line pipeline (detailed analysis)
    5. Updates Elasticsearch with processing results
    
    The entire pipeline runs in one go without batch loops.
    """
    
    def __init__(self, max_concurrent_claims: int = 20):
        """Initialize the denial processing supercomponent.
        
        Args:
            max_concurrent_claims: Maximum number of claims to process concurrently
        """
        self.max_concurrent_claims = max_concurrent_claims
        self.pipeline = AsyncPipeline()
        self._build_pipeline()
    
    def _build_pipeline(self) -> None:
        """Build the denial processing pipeline."""
        
        # Component 1: Retrieve denied claims from database
        self.pipeline.add_component(
            "denied_claims_retriever",
            DeniedClaimsRetrieverNode(mcp_server_url=settings.MCP_SERVER_URL)
        )
        
        # Component 2: Filter out existing claims
        self.pipeline.add_component(
            "existing_claims_filter",
            ExistingClaimsFilterNode()
        )
        
        # Component 3: Store new claims in Elasticsearch
        self.pipeline.add_component(
            "claims_to_es",
            ClaimsToElasticsearchNode()
        )
        
        # Component 4: Process claims in parallel with sub-pipelines
        claim_processor = ClaimProcessorNode(max_concurrent=self.max_concurrent_claims)
        self.pipeline.add_component(
            "parallel_claims_processor",
            ParallelClaimsProcessorNode(claim_processor=claim_processor)
        )
        
        # Component 5: Update status in Elasticsearch
        self.pipeline.add_component(
            "update_status",
            UpdateClaimsStatusNode()
        )
        
        # Connect the pipeline
        self.pipeline.connect(
            "denied_claims_retriever.claims",
            "existing_claims_filter.claims"
        )
        self.pipeline.connect(
            "existing_claims_filter.filtered_claims",
            "claims_to_es.claims"
        )
        self.pipeline.connect(
            "claims_to_es.stored_claims",
            "parallel_claims_processor.claims"
        )
    
    async def run_async(
        self,
        connection_id: str,
        org_id: str,
        run_by_timestamp: Optional[str] = None,
        is_notes: str = "false",
        **kwargs: Any
    ) -> dict[str, Any]:
        """Run the complete denial processing pipeline.
        
        Args:
            connection_id: MCP database connection identifier
            org_id: Organization ID for multi-tenant isolation
            run_by_timestamp: Optional timestamp to filter claims (default: 1 year ago)
            is_notes: Flag for notes processing (default: "false")
            **kwargs: Additional parameters
            
        Returns:
            Dictionary containing pipeline results with status, summary, and details
        """
        logger.info(f"Starting denial processing for org_id={org_id}")
        pipeline_start = datetime.now()
        
        try:
            # Step 1: Retrieve and store claims
            logger.info("Step 1: Retrieving and storing claims...")
            
            step1_result = await self.pipeline.run_async({
                "denied_claims_retriever": {
                    "connection_id": connection_id,
                    "org_id": org_id,
                    "run_by_timestamp": run_by_timestamp
                },
                "existing_claims_filter": {
                    "org_id": org_id
                }
            })
            
            stored_claims = step1_result["claims_to_es"]["stored_claims"]
            
            if not stored_claims:
                logger.info("No new claims to process")
                return self._create_no_claims_response(org_id, pipeline_start)
            
            logger.info(f"Retrieved and stored {len(stored_claims)} new claims")
            
            # Step 2: Process all claims in parallel
            logger.info(f"Step 2: Processing {len(stored_claims)} claims in parallel...")
            
            step2_result = await self.pipeline.run_async({
                "parallel_claims_processor": {
                    "claims": stored_claims,
                    "connection_id": connection_id,
                    "org_id": org_id,
                    "is_notes": is_notes
                }
            })
            
            processing_results = step2_result["parallel_claims_processor"]["processing_results"]
            
            # Step 3: Update Elasticsearch with results
            logger.info("Step 3: Updating Elasticsearch with processing results...")
            
            step3_result = await self.pipeline.run_async({
                "update_status": {
                    "claims": stored_claims,
                    "processing_results": processing_results
                }
            })
            
            update_results = step3_result["update_status"]["update_results"]
            
            # Prepare final response
            return self._create_success_response(
                org_id=org_id,
                stored_claims=stored_claims,
                processing_results=processing_results,
                update_results=update_results,
                pipeline_start=pipeline_start
            )
            
        except Exception as e:
            logger.error(f"Denial processing pipeline failed: {e}")
            return self._create_error_response(org_id, str(e), pipeline_start)
    
    def _create_success_response(
        self,
        org_id: str,
        stored_claims: list[dict],
        processing_results: list[dict],
        update_results: dict,
        pipeline_start: datetime
    ) -> dict[str, Any]:
        """Create success response with summary and details."""
        processing_time = (datetime.now() - pipeline_start).total_seconds()
        
        # Count results
        completed = sum(1 for r in processing_results if r.get("status") == "completed")
        failed = sum(1 for r in processing_results if r.get("status") == "failed")
        placeholder = len(processing_results) - completed - failed
        
        summary = {
            "org_id": org_id,
            "total_claims_retrieved": len(stored_claims),
            "claims_processed": len(processing_results),
            "completed": completed,
            "failed": failed,
            "placeholder_processing": placeholder,
            "elasticsearch_updated": update_results.get("updated", 0),
            "elasticsearch_failed": update_results.get("failed", 0),
            "processing_time_seconds": processing_time,
            "avg_time_per_claim": processing_time / len(stored_claims) if stored_claims else 0
        }
        
        details = {
            "stored_claims": stored_claims,
            "processing_results": processing_results,
            "update_results": update_results
        }
        
        logger.info(
            f"Denial processing completed: "
            f"total={len(stored_claims)}, completed={completed}, failed={failed}, "
            f"time={processing_time:.2f}s"
        )
        
        return {
            "status": "success",
            "summary": summary,
            "details": details
        }
    
    def _create_no_claims_response(self, org_id: str, pipeline_start: datetime) -> dict[str, Any]:
        """Create response for when no claims need processing."""
        processing_time = (datetime.now() - pipeline_start).total_seconds()
        
        logger.info(f"No new claims to process for org_id={org_id}")
        
        return {
            "status": "completed",
            "message": "No new claims to process",
            "summary": {
                "org_id": org_id,
                "total_claims_retrieved": 0,
                "claims_processed": 0,
                "completed": 0,
                "failed": 0,
                "placeholder_processing": 0,
                "elasticsearch_updated": 0,
                "elasticsearch_failed": 0,
                "processing_time_seconds": processing_time,
                "avg_time_per_claim": 0
            }
        }
    
    def _create_error_response(self, org_id: str, error: str, pipeline_start: datetime) -> dict[str, Any]:
        """Create error response."""
        processing_time = (datetime.now() - pipeline_start).total_seconds()
        
        logger.error(f"Denial processing failed for org_id={org_id}: {error}")
        
        return {
            "status": "failed",
            "error": error,
            "summary": {
                "org_id": org_id,
                "total_claims_retrieved": 0,
                "claims_processed": 0,
                "completed": 0,
                "failed": 0,
                "placeholder_processing": 0,
                "elasticsearch_updated": 0,
                "elasticsearch_failed": 0,
                "processing_time_seconds": processing_time,
                "avg_time_per_claim": 0
            }
        }
    
    def run(
        self,
        connection_id: str,
        org_id: str,
        run_by_timestamp: Optional[str] = None,
        is_notes: str = "false",
        **kwargs: Any
    ) -> dict[str, Any]:
        """Synchronous wrapper for run_async."""
        return asyncio.run(
            self.run_async(
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
                is_notes=is_notes,
                **kwargs
            )
        )
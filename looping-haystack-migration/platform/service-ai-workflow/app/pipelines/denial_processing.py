# app/pipelines/denial_processing.py
"""Denial processing pipeline for bulk processing of denied claims."""

from typing import Any

from haystack import Pipeline
from library_ai_logging.logging_config import setup_logging

from app.components.processors.denial_super_component import DenialProcessingSuperComponent

logger = setup_logging()


def build_denial_processing_pipeline() -> Pipeline:
    """Build and return a denial processing Haystack pipeline.
    
    This function creates a pipeline wrapper around the DenialProcessingSuperComponent
    for compatibility with the pipeline registry.
    """
    # Create the supercomponent
    processor = DenialProcessingSuperComponent()
    
    # Return the processor's internal pipeline
    return processor.pipeline


class DenialProcessingPipeline:
    """Pipeline wrapper for denial processing.
    
    This class provides the async run interface expected by the API endpoint.
    """
    
    def __init__(self, *, enable_tracing: bool = False, max_concurrent_claims: int = 20):
        """Initialize the denial processing pipeline.
        
        Args:
            enable_tracing: Whether to enable Haystack tracing for debugging
            max_concurrent_claims: Maximum number of claims to process concurrently
        """
        self.enable_tracing = enable_tracing
        self.max_concurrent_claims = max_concurrent_claims
        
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
        run_by_timestamp: str = None,
        is_notes: str = "false",
    ) -> dict[str, Any]:
        """Run the denial processing pipeline.
        
        Args:
            connection_id: MCP database connection identifier
            org_id: Organization ID for multi-tenant isolation
            run_by_timestamp: Optional timestamp to filter claims (default: 1 year ago)
            is_notes: Flag for notes processing (default: "false")
            
        Returns:
            Dictionary containing pipeline results with status, summary, and details
        """
        logger.info(
            f"Starting denial processing pipeline: "
            f"org_id={org_id}, max_concurrent={self.max_concurrent_claims}"
        )
        
        try:
            # Create and run the supercomponent
            processor = DenialProcessingSuperComponent(
                max_concurrent_claims=self.max_concurrent_claims
            )
            
            result = await processor.run_async(
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
                is_notes=is_notes,
            )
            
            logger.info(
                f"Denial processing pipeline completed: "
                f"status={result.get('status')}, "
                f"claims_processed={result.get('summary', {}).get('claims_processed', 0)}"
            )
            
            return result
            
        except Exception as e:
            logger.error(f"Denial processing pipeline failed: {e}")
            raise RuntimeError(f"Denial processing pipeline failed: {e}") from e
    
    def run_sync(
        self,
        connection_id: str,
        org_id: str,
        run_by_timestamp: str = None,
        is_notes: str = "false",
    ) -> dict[str, Any]:
        """Synchronous wrapper for the async run method.
        
        Args:
            connection_id: MCP database connection identifier
            org_id: Organization ID for multi-tenant isolation
            run_by_timestamp: Optional timestamp to filter claims (default: 1 year ago)
            is_notes: Flag for notes processing (default: "false")
            
        Returns:
            Dictionary containing pipeline results
        """
        import asyncio
        
        return asyncio.run(
            self.run(
                connection_id=connection_id,
                org_id=org_id,
                run_by_timestamp=run_by_timestamp,
                is_notes=is_notes,
            )
        )
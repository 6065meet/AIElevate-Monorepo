"""Gateway component for extracting claim data from process_single_claim pipeline results."""

from typing import Any, Dict

from haystack import component
from library_ai_logging.logging_config import setup_logging

logger = setup_logging()


@component
class ExtractClaimDataNode:
    """Extracts claim data from process_single_claim pipeline results."""
    
    def __init__(self):
        """Initialize the extract claim data node."""
        pass
    
    @component.output_types(claim_data=Dict[str, Any], save_result=Dict[str, Any])
    def run(
        self,
        frontend_output: Dict[str, Any],
        save_result: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Sync wrapper - raises error as this component requires async."""
        raise NotImplementedError(
            "ExtractClaimDataNode only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )
    
    @component.output_types(claim_data=Dict[str, Any], save_result=Dict[str, Any])
    async def run_async(
        self,
        frontend_output: Dict[str, Any],
        save_result: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Async variant to extract claim data and save result.
        
        Args:
            frontend_output: The processed claim frontend output from ProcessSingleClaimPipeline
            save_result: The save result from ProcessSingleClaimPipeline
            
        Returns:
            Dictionary with two keys:
            - claim_data: The extracted claim data (for notes pushing)
            - save_result: The save result (for result aggregation)
        """
        logger.info("Extract claim data component called")
        return {
            "claim_data": frontend_output,
            "save_result": save_result,
        }
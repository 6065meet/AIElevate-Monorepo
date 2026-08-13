"""DenialAnalyzer Haystack component for analyzing claim denials.

This component analyzes denied service lines to identify denial reasons,
categorize denials, and extract CARC/RARC codes. It's the first LLM-based
agent in the pipeline.

Example usage:
    ```python
    analyzer = DenialAnalyzer(temperature=0.0)
    result = analyzer.run(working_memory=claim_data)
    denial_analysis = result["denial_analysis"]
    ```
"""

import json
import logging
from typing import Any, Dict, Optional

from haystack import component
from pydantic import ValidationError

import sys
from pathlib import Path

# Add v2_1 directory to path for utils imports
v2_1_dir = Path(__file__).parent.parent.parent
if str(v2_1_dir) not in sys.path:
    sys.path.insert(0, str(v2_1_dir))

from .models import ClaimAnalysis
from .prompts import DenialAnalyzerPrompts
from .utils import build_user_content
from utils.llm_client import LLMClientQwen3Azure

logger = logging.getLogger(__name__)


@component
class DenialAnalyzer:
    """Analyzes denied service lines using LLM to extract denial reasons.
    
    This component is the first LLM agent in the pipeline. It analyzes the
    service lines from working memory to:
    1. Provide claim-level denial analysis
    2. Extract denial details for each denied service line
    3. Categorize denials (coding, coverage, medical necessity, etc.)
    4. Extract CARC/RARC codes
    
    The output guides all downstream analysis components.
    """

    def __init__(self, temperature: float = 0.0):
        """Initialize DenialAnalyzer component.
        
        Args:
            temperature: LLM sampling temperature (0.0 = deterministic, default)
        """
        self.temperature = temperature
        self.llm_client = LLMClientQwen3Azure()
        self.prompts = DenialAnalyzerPrompts()
        logger.info(f"DenialAnalyzer initialized with temperature={temperature}")

    @component.output_types(
        denial_analysis=Dict[str, Any],
        error=Optional[str]
    )
    def run(self, working_memory: Dict[str, Any]) -> Dict[str, Any]:
        """Analyze denial reasons from working memory.
        
        Args:
            working_memory: Structured claim data with service_lines
            
        Returns:
            Dict with:
                - denial_analysis: ClaimAnalysis model as dict
                - error: None if successful, error message otherwise
        """
        try:
            # Build user prompt
            user_content = build_user_content(working_memory)

            # Prepare messages
            messages = [
                {"role": "system", "content": self.prompts.system},
                {"role": "user", "content": user_content}
            ]

            # Get response schema
            response_schema = ClaimAnalysis.model_json_schema()

            logger.info("Calling LLM for denial analysis")
            
            # Call LLM with structured output
            raw_result = self.llm_client.chat_completion(
                messages=messages,
                temperature=self.temperature,
                max_tokens=32000,
                response_schema=response_schema,
                retries=3,
            )

            # Parse JSON string response
            parsed = json.loads(raw_result)

            # Validate against Pydantic model
            claim_analysis = ClaimAnalysis.model_validate(parsed)
            
            logger.info(
                f"Denial analysis complete: {len(claim_analysis.denied_service_lines)} denied lines"
            )

            return {
                "denial_analysis": claim_analysis.model_dump(),
                "error": None,
            }

        except ValidationError as e:
            error_msg = f"DenialAnalyzer validation failed: {str(e)}"
            logger.error(error_msg)
            return {
                "denial_analysis": {},
                "error": error_msg,
            }
        except Exception as e:
            error_msg = f"DenialAnalyzer failed: {str(e)}"
            logger.exception(error_msg)
            return {
                "denial_analysis": {},
                "error": error_msg,
            }

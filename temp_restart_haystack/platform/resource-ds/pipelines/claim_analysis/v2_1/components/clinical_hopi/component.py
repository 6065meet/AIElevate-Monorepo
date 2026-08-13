"""Clinical HOPI Agent - Haystack component for HOPI analysis."""

import json
import logging
import sys
from pathlib import Path
from typing import Any, Dict, Optional

from haystack import component
from pydantic import ValidationError

# Add v2_1 to path for utils
v2_1_dir = Path(__file__).parent.parent.parent
if str(v2_1_dir) not in sys.path:
    sys.path.insert(0, str(v2_1_dir))

from .models import HOPIAnalysis
from .prompts import HOPIPrompts
from .utils import extract_denial_summary, format_hopi_data
from utils.llm_client import LLMClientQwen3Azure

logger = logging.getLogger(__name__)


@component
class ClinicalHOPI:
    """Analyzes History of Present Illness (HOPI) clinical data.
    
    This component extracts and synthesizes HOPI information relevant to
    denied medical procedures, providing clinical context for RCM directors.
    """
    
    def __init__(self, temperature: float = 0.3):
        """Initialize Clinical HOPI component.
        
        Args:
            temperature: LLM temperature (0.3 for moderate creativity in narrative)
        """
        self.temperature = temperature
        self.llm_client = LLMClientQwen3Azure()
        self.prompts = HOPIPrompts()
        
        logger.info(f"ClinicalHOPI initialized with temperature={temperature}")
    
    @component.output_types(
        hopi_analysis=Dict[str, Any],
        error=Optional[str]
    )
    def run(
        self,
        working_memory: Dict[str, Any],
        denial_analysis: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Analyze HOPI clinical data.
        
        Args:
            working_memory: Claim data with hopi field
            denial_analysis: Denial analysis output from DenialAnalyzer
            
        Returns:
            Dict with:
                - hopi_analysis: HOPIAnalysis as dict
                - error: None if successful, error message otherwise
        """
        try:
            # Extract claim context
            claim_id = working_memory.get("claim_id_nbr", "unknown")
            service_date = working_memory.get("service_date", "unknown")
            hopi_data = working_memory.get("hopi", [])
            
            # Handle missing HOPI data
            if not hopi_data:
                logger.warning(f"No HOPI data for claim {claim_id}")
                return {
                    "hopi_analysis": {
                        "analysis": "No HOPI data available for this claim."
                    },
                    "error": None,
                }
            
            # Build user content
            denial_summary = extract_denial_summary(denial_analysis)
            hopi_formatted = format_hopi_data(hopi_data)
            
            user_content = self.prompts.user_template.format(
                claim_id=claim_id,
                service_date=service_date,
                denial_summary=denial_summary,
                hopi_data=hopi_formatted,
            )
            
            # Build messages
            messages = [
                {"role": "system", "content": self.prompts.system},
                {"role": "user", "content": user_content},
            ]
            
            # Get response schema
            response_schema = HOPIAnalysis.model_json_schema()
            
            # Call LLM
            logger.info(f"Calling LLM for HOPI analysis (claim {claim_id})")
            
            raw_result = self.llm_client.chat_completion(
                messages=messages,
                temperature=self.temperature,
                response_schema=response_schema,
                max_tokens=32000,
            )
            
            # Validate response
            output = HOPIAnalysis.model_validate(json.loads(raw_result))
            
            logger.info(f"HOPI analysis complete for claim {claim_id}")
            
            return {
                "hopi_analysis": output.model_dump(),
                "error": None,
            }
            
        except ValidationError as e:
            error_msg = f"HOPI validation failed: {str(e)}"
            logger.error(error_msg)
            return {
                "hopi_analysis": {},
                "error": error_msg,
            }
        except Exception as e:
            error_msg = f"HOPI analysis failed: {str(e)}"
            logger.exception(error_msg)
            return {
                "hopi_analysis": {},
                "error": error_msg,
            }

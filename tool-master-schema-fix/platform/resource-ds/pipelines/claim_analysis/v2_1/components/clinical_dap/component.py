"""Clinical DAP Agent - Haystack component."""

import json
import logging
import sys
from pathlib import Path
from typing import Any, Dict, Optional

from haystack import component
from pydantic import ValidationError

v2_1_dir = Path(__file__).parent.parent.parent
if str(v2_1_dir) not in sys.path:
    sys.path.insert(0, str(v2_1_dir))

from .models import DAPAnalysis
from .prompts import DAPPrompts
from .utils import extract_denial_summary, format_dap_data
from utils.llm_client import LLMClientQwen3Azure

logger = logging.getLogger(__name__)


@component
class ClinicalDAP:
    """Analyzes Diagnosis/Assessment/Plan (DAP) clinical data."""
    
    def __init__(self, temperature: float = 0.3):
        self.temperature = temperature
        self.llm_client = LLMClientQwen3Azure()
        self.prompts = DAPPrompts()
        logger.info(f"ClinicalDAP initialized with temperature={temperature}")
    
    @component.output_types(
        dap_analysis=Dict[str, Any],
        error=Optional[str]
    )
    def run(
        self,
        working_memory: Dict[str, Any],
        denial_analysis: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Analyze DAP clinical data."""
        try:
            claim_id = working_memory.get("claim_id_nbr", "unknown")
            service_date = working_memory.get("service_date", "unknown")
            dap_data = working_memory.get("dap", [])
            
            if not dap_data:
                logger.warning(f"No DAP data for claim {claim_id}")
                return {
                    "dap_analysis": {
                        "analysis": "No DAP data available for this claim."
                    },
                    "error": None,
                }
            
            denial_summary = extract_denial_summary(denial_analysis)
            dap_formatted = format_dap_data(dap_data)
            
            user_content = self.prompts.user_template.format(
                claim_id=claim_id,
                service_date=service_date,
                denial_summary=denial_summary,
                dap_data=dap_formatted,
            )
            
            messages = [
                {"role": "system", "content": self.prompts.system},
                {"role": "user", "content": user_content},
            ]
            
            response_schema = DAPAnalysis.model_json_schema()
            
            logger.info(f"Calling LLM for DAP analysis (claim {claim_id})")
            
            raw_result = self.llm_client.chat_completion(
                messages=messages,
                temperature=self.temperature,
                response_schema=response_schema,
                max_tokens=32000,
            )
            
            output = DAPAnalysis.model_validate(json.loads(raw_result))
            
            logger.info(f"DAP analysis complete for claim {claim_id}")
            
            return {
                "dap_analysis": output.model_dump(),
                "error": None,
            }
            
        except ValidationError as e:
            error_msg = f"DAP validation failed: {str(e)}"
            logger.error(error_msg)
            return {"dap_analysis": {}, "error": error_msg}
        except Exception as e:
            error_msg = f"DAP analysis failed: {str(e)}"
            logger.exception(error_msg)
            return {"dap_analysis": {}, "error": error_msg}

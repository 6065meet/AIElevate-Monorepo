"""Clinical Orders Agent - Haystack component."""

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

from .models import OrdersAnalysis
from .prompts import OrdersPrompts
from .utils import extract_denial_summary, format_orders_data
from utils.llm_client import LLMClientQwen3Azure

logger = logging.getLogger(__name__)


@component
class ClinicalOrders:
    """Analyzes clinical orders data."""
    
    def __init__(self, temperature: float = 0.3):
        self.temperature = temperature
        self.llm_client = LLMClientQwen3Azure()
        self.prompts = OrdersPrompts()
        logger.info(f"ClinicalOrders initialized with temperature={temperature}")
    
    @component.output_types(
        orders_analysis=Dict[str, Any],
        error=Optional[str]
    )
    def run(
        self,
        working_memory: Dict[str, Any],
        denial_analysis: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Analyze clinical orders data."""
        try:
            claim_id = working_memory.get("claim_id_nbr", "unknown")
            service_date = working_memory.get("service_date", "unknown")
            orders_data = working_memory.get("orders", [])
            
            if not orders_data:
                logger.warning(f"No orders data for claim {claim_id}")
                return {
                    "orders_analysis": {
                        "analysis": "No orders data available for this claim."
                    },
                    "error": None,
                }
            
            denial_summary = extract_denial_summary(denial_analysis)
            orders_formatted = format_orders_data(orders_data)
            
            user_content = self.prompts.user_template.format(
                claim_id=claim_id,
                service_date=service_date,
                denial_summary=denial_summary,
                orders_data=orders_formatted,
            )
            
            messages = [
                {"role": "system", "content": self.prompts.system},
                {"role": "user", "content": user_content},
            ]
            
            response_schema = OrdersAnalysis.model_json_schema()
            
            logger.info(f"Calling LLM for orders analysis (claim {claim_id})")
            
            raw_result = self.llm_client.chat_completion(
                messages=messages,
                temperature=self.temperature,
                response_schema=response_schema,
                max_tokens=32000,
            )
            
            output = OrdersAnalysis.model_validate(json.loads(raw_result))
            
            logger.info(f"Orders analysis complete for claim {claim_id}")
            
            return {
                "orders_analysis": output.model_dump(),
                "error": None,
            }
            
        except ValidationError as e:
            error_msg = f"Orders validation failed: {str(e)}"
            logger.error(error_msg)
            return {"orders_analysis": {}, "error": error_msg}
        except Exception as e:
            error_msg = f"Orders analysis failed: {str(e)}"
            logger.exception(error_msg)
            return {"orders_analysis": {}, "error": error_msg}

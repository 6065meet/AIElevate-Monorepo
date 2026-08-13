import json
import logging
from typing import Optional

from haystack import component
from ...models import AugmentedQuery
from ...utils.llm_client import LLMClient
from .prompts import AUGMENT_QUERY_PROMPT

logger = logging.getLogger(__name__)


@component
class QueryAugmentor:
    """
    A Haystack component that uses an LLM to augment a raw plan name with
    definitions, keywords, and regex patterns for better matching.
    """

    def __init__(self, llm_client: Optional[LLMClient] = None):
        """
        Initializes the QueryAugmentor.
        :param llm_client: An instance of LLMClient. If None, a new one is created.
        """
        self.llm_client = llm_client or LLMClient()

    @component.output_types(augmented_query=AugmentedQuery)
    def run(
        self,
        raw_plan_name: Optional[str] = None,
        payer_number_id: Optional[str] = None,
        insurance_type_code: Optional[str] = None,
    ):
        """
        Augments the raw plan name using the LLM.
        """
        if not raw_plan_name:
            return {
                "augmented_query": None
            }  # This branch should not be executed if hit occurred

        prompt = AUGMENT_QUERY_PROMPT.format(
            raw_plan_name=raw_plan_name,
            payer_number_id=payer_number_id or "N/A",
            insurance_type_code=insurance_type_code or "N/A",
        )

        schema = {
            "type": "object",
            "properties": {
                "definition": {"type": "string"},
                "keywords": {"type": "array", "items": {"type": "string"}},
                "regex_positive": {"type": "string"},
                "regex_negative": {"type": "string", "nullable": True},
            },
            "required": ["definition", "keywords", "regex_positive"],
        }

        try:
            resp_str = self.llm_client.chat_completion(
                messages=[{"role": "user", "content": prompt}], response_schema=schema
            )
            if not resp_str:
                raise ValueError("LLM returned empty response")

            aug_data = json.loads(resp_str)
            return {"augmented_query": AugmentedQuery(**aug_data)}
        except Exception as e:
            logger.error(f"Query augmentation failed for {raw_plan_name}: {e}")
            # Fallback
            return {
                "augmented_query": AugmentedQuery(
                    definition=raw_plan_name,
                    keywords=[raw_plan_name],
                    regex_positive=raw_plan_name,
                    regex_negative=None,
                )
            }

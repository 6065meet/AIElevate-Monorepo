"""Query augmentation processor for the plan-mapping workflow.

This processor expands a raw plan name into structured search inputs for the
workflow's hybrid retrieval stage.
"""

import json
from typing import Any

from haystack.utils import Secret
from library_ai_logging.logging_config import setup_logging

from app.components.llm.retry_chat_generator import RetryableChatGenerator
from app.core.config import settings
from app.models.plan_mapping import AugmentedQuery
from app.observability import described_component as component

from ..prompts import PLAN_MAPPING_AUGMENT_SYSTEM, PLAN_MAPPING_AUGMENT_USER

logger = setup_logging()


@component
class QueryAugmentorNode:
    """Use an LLM to augment a raw plan name with definitions, keywords, and regex."""

    def __init__(
        self,
        generator: RetryableChatGenerator | None = None,
        max_retries: int | None = None,
    ) -> None:
        """Initialize the query augmentor with an optional LLM generator."""
        self.model = settings.GPT_MODEL_NAME or "inclusionAI/Qwen3-32B-AWorld"
        self.generator = generator or RetryableChatGenerator(
            model=self.model,
            api_base_url=settings.LLM_SERVICE_URL,
            api_key=Secret.from_token(settings.CHAT_OPENAI_API_KEY or "not-used"),
            timeout=settings.LLM_TIMEOUT,
            max_retries=max_retries or settings.LLM_MAX_RETRIES,
            wait_start=settings.LLM_RETRY_WAIT_START,
            wait_multiplier=settings.LLM_RETRY_WAIT_MULTIPLIER,
            max_wait=settings.LLM_RETRY_MAX_WAIT,
        )

    @component.output_types(augmented_query=AugmentedQuery)
    def run(
        self,
        raw_plan_name: str | None = None,
        payer_number_id: str | None = None,
    ) -> dict[str, Any]:
        """Sync stub that enforces async execution."""
        raise NotImplementedError(
            "QueryAugmentorNode only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(augmented_query=AugmentedQuery)
    async def run_async(
        self,
        raw_plan_name: str | None = None,
        payer_number_id: str | None = None,
    ) -> dict[str, Any]:
        """Augment the raw plan name into structured retrieval inputs."""
        if not raw_plan_name:
            return {
                "augmented_query": AugmentedQuery(
                    definition="",
                    keywords=[],
                    regex_positive="",
                    regex_negative=None,
                )
            }

        user_content = PLAN_MAPPING_AUGMENT_USER.replace(
            "{{ raw_plan_name }}", raw_plan_name
        ).replace("{{ payer_number_id }}", payer_number_id or "N/A")

        try:
            messages = [
                {"role": "system", "content": PLAN_MAPPING_AUGMENT_SYSTEM},
                {"role": "user", "content": user_content},
            ]

            response = await self.generator.run_chat_completions_async(
                messages=messages,
                model=self.model,
                temperature=0.0,
                response_format={"type": "json_object"},
            )

            content = response.choices[0].message.content
            if not content:
                raise ValueError("LLM returned empty response")
            aug_data = json.loads(content)
            missing = [
                field
                for field in ("definition", "keywords", "regex_positive")
                if not aug_data.get(field)
            ]
            if missing:
                raise ValueError(f"LLM response missing required fields: {missing}")

            return {"augmented_query": AugmentedQuery(**aug_data)}

        except Exception as exc:
            logger.error(f"Query augmentation failed for '{raw_plan_name}': {exc}")
            return {
                "augmented_query": AugmentedQuery(
                    definition=raw_plan_name,
                    keywords=[raw_plan_name],
                    regex_positive=raw_plan_name,
                    regex_negative=None,
                )
            }

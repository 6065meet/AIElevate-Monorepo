"""Enhanced-local payer policy mapper using structured chat completions."""

from typing import Any

from haystack.components.builders import PromptBuilder
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret

from app.components.llm.retry_chat_generator import RetryableChatGenerator
from app.components.llm.structured_chat import (
    build_json_schema_response_format,
    run_pydantic_chat_async,
)
from app.core.config import settings
from app.models.coverage import PayerPolicyMapping
from app.observability import described_component as component
from app.pipelines.process_single_claim.prompts.coverage_analysis_prompts import (
    PayerPolicyMapperPrompts,
)

_payer_mapper_prompts = PayerPolicyMapperPrompts()


@component
class PayerPolicyMapperEnhancedNode:
    """LLM mapper that resolves payer names to canonical policy families."""

    def __init__(
        self,
        llm_generator: RetryableChatGenerator | None = None,
    ) -> None:
        """Initialize the enhanced payer mapper."""
        self.llm_generator = llm_generator or RetryableChatGenerator(
            model=settings.GPT_MODEL_NAME or "inclusionAI/Qwen3-32B-AWorld",
            api_key=Secret.from_token(settings.CHAT_OPENAI_API_KEY or "not-used"),
            api_base_url=settings.LLM_SERVICE_URL,
            max_retries=3,
            wait_start=settings.LLM_RETRY_WAIT_START,
            wait_multiplier=settings.LLM_RETRY_WAIT_MULTIPLIER,
            max_wait=settings.LLM_RETRY_MAX_WAIT,
            generation_kwargs={
                "response_format": build_json_schema_response_format(PayerPolicyMapping)
            },
        )
        self.prompt_builder = PromptBuilder(template=_payer_mapper_prompts.user)
        self.max_tokens = 3200

    @component.output_types(mapping=PayerPolicyMapping)
    def run(
        self,
        payer_name: str,
        payer_alias: str | None = None,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Payer mapping only supports async execution."""
        raise NotImplementedError(
            "PayerPolicyMapperEnhancedNode only supports async execution. "
            "Use run_async()."
        )

    @component.output_types(mapping=PayerPolicyMapping)
    async def run_async(
        self,
        payer_name: str,
        payer_alias: str | None = None,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Map payer name and alias to canonical policy metadata."""
        user_prompt = self.prompt_builder.run(
            payer_name=payer_name,
            payer_alias=payer_alias or "",
        )
        messages = [
            ChatMessage.from_system(_payer_mapper_prompts.system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]
        mapping = await run_pydantic_chat_async(
            generator=self.llm_generator,
            messages=messages,
            output_model=PayerPolicyMapping,
            temperature=temperature,
            max_tokens=self.max_tokens,
        )
        return {"mapping": mapping}

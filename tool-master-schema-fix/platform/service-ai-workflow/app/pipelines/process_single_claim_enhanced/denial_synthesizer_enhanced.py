"""Enhanced denial synthesis component skeleton."""

import json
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
from app.models.denial_enhanced import DenialEnhanced
from app.observability import described_component as component

from .prompts.denial_synthesis_enhanced import (
    DenialSynthesisEnhancedPrompts,
)


@component
class DenialSynthesizerEnhancedNode:
    """Synthesizes enhanced denial outputs for a claim."""

    def __init__(
        self,
        llm_generator: RetryableChatGenerator | None = None,
    ) -> None:
        """Initialize the enhanced denial synthesizer."""
        self.llm_generator = llm_generator or RetryableChatGenerator(
            model=settings.GPT_MODEL_NAME or "inclusionAI/Qwen3-32B-AWorld",
            api_key=Secret.from_token(settings.CHAT_OPENAI_API_KEY or "not-used"),
            api_base_url=settings.LLM_SERVICE_URL,
            max_retries=3,
            wait_start=settings.LLM_RETRY_WAIT_START,
            wait_multiplier=settings.LLM_RETRY_WAIT_MULTIPLIER,
            max_wait=settings.LLM_RETRY_MAX_WAIT,
            generation_kwargs={
                "response_format": build_json_schema_response_format(DenialEnhanced)
            },
        )
        self.prompts = DenialSynthesisEnhancedPrompts()
        self.prompt_builder = PromptBuilder(template=self.prompts.user_template)
        self.max_tokens = 32000

    @component.output_types(denial=DenialEnhanced)
    def run(
        self,
        claim_id: str,
        service_lines: list[dict[str, Any]],
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Sync wrapper enforcing async execution."""
        raise NotImplementedError(
            "DenialSynthesizerEnhancedNode only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(denial=DenialEnhanced)
    async def run_async(
        self,
        claim_id: str,
        service_lines: list[dict[str, Any]],
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Generate enhanced denial synthesis output."""
        if not service_lines:
            raise ValueError("service_lines cannot be empty")

        service_lines_json = json.dumps(service_lines, ensure_ascii=False)
        user_prompt = self.prompt_builder.run(
            claim_id=claim_id,
            service_lines_json=service_lines_json,
        )
        messages = [
            ChatMessage.from_system(self.prompts.system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]
        denial = await run_pydantic_chat_async(
            generator=self.llm_generator,
            messages=messages,
            output_model=DenialEnhanced,
            temperature=temperature,
            max_tokens=self.max_tokens,
        )
        denial.claim_id = claim_id
        return {"denial": denial}

"""Enhanced clinical evidence analyzer components.

This module contains the source-specific clinical evidence nodes used by the
enhanced claim flow. Each node is responsible for one clinical source, while
shared generator construction, denial-context shaping, and bundle validation are
kept local to this file so the orchestrator can stay focused on wiring.
"""

from typing import Any

from haystack.components.builders import PromptBuilder
from haystack.dataclasses import ChatMessage
from haystack.utils import Secret
from pydantic import BaseModel, ConfigDict, Field

from app.components.llm.retry_chat_generator import RetryableChatGenerator
from app.components.llm.structured_chat import (
    build_json_schema_response_format,
    run_pydantic_chat_async,
)
from app.core.config import settings
from app.models.clinical_evidence_enhanced import ClinicalEvidenceBundleEnhanced
from app.models.denial_enhanced import DenialEnhanced
from app.observability import described_component as component

from ..prompts.clinical_evidence_enhanced import (
    ClinicalNotesEnhancedPrompts,
    DapEnhancedPrompts,
    HopiEnhancedPrompts,
    OrdersEnhancedPrompts,
    PhysicalExamEnhancedPrompts,
)


class _ClinicalNarrativeOutput(BaseModel):
    """DS-aligned per-source clinical narrative output."""

    model_config = ConfigDict(extra="forbid")
    analysis: str = Field(...)


def _build_retry_generator(
    output_model: type[BaseModel] | None = None,
) -> RetryableChatGenerator:
    """Create the standard retry-aware generator for enhanced analyzers."""
    generation_kwargs = (
        {"response_format": build_json_schema_response_format(output_model)}
        if output_model is not None
        else None
    )
    return RetryableChatGenerator(
        model=settings.GPT_MODEL_NAME or "inclusionAI/Qwen3-32B-AWorld",
        api_key=Secret.from_token(settings.CHAT_OPENAI_API_KEY or "not-used"),
        api_base_url=settings.LLM_SERVICE_URL,
        max_retries=3,
        wait_start=settings.LLM_RETRY_WAIT_START,
        wait_multiplier=settings.LLM_RETRY_WAIT_MULTIPLIER,
        max_wait=settings.LLM_RETRY_MAX_WAIT,
        generation_kwargs=generation_kwargs,
    )


def _denial_to_prompt_context(
    denial: DenialEnhanced | dict[str, Any],
) -> tuple[str, str]:
    """Extract claim_id and DS-style denial summary text for prompt context."""
    denial_dict = denial.model_dump() if hasattr(denial, "model_dump") else denial
    claim_id = str(denial_dict.get("claim_id", ""))
    denial_summary = str(denial_dict.get("claims_info", "") or "")
    if len(denial_summary) > 500:
        denial_summary = denial_summary[:500] + "..."
    return claim_id, denial_summary


def _validate_bundle(
    parsed_result: Any,
    claim_id: str,
    source: str,
) -> ClinicalEvidenceBundleEnhanced:
    """Validate DS-style narrative output and normalize to enhanced bundle."""
    if not parsed_result:
        raise ValueError(f"{source} analyzer returned empty parsed_result")

    if isinstance(parsed_result, _ClinicalNarrativeOutput):
        parsed = parsed_result
    elif isinstance(parsed_result, dict):
        parsed = _ClinicalNarrativeOutput.model_validate(parsed_result)
    else:
        parsed = _ClinicalNarrativeOutput.model_validate(
            {"analysis": getattr(parsed_result, "analysis", "")}
        )

    return ClinicalEvidenceBundleEnhanced(
        claim_id=claim_id,
        source=source,
        narrative_summary=parsed.analysis,
        service_line_evidence=[],
    )


@component
class HopiEnhancedAgentNode:
    """Extracts enhanced HOPI clinical evidence."""

    def __init__(
        self,
        llm_generator: RetryableChatGenerator | None = None,
    ) -> None:
        """Initialize the HOPI enhanced analyzer."""
        self.llm_generator = llm_generator or _build_retry_generator(
            _ClinicalNarrativeOutput
        )
        prompts = HopiEnhancedPrompts()
        self._system = prompts.system
        self.prompt_builder = PromptBuilder(template=prompts.user_template)
        self.max_tokens = 32000

    @component.output_types(clinical_evidence=dict[str, Any])
    def run(
        self,
        service_date: str,
        hopi: str,
        denial: DenialEnhanced | dict[str, Any],
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Run sync variant (unsupported)."""
        raise NotImplementedError(
            "HopiEnhancedAgentNode only supports async execution. Use run_async()."
        )

    @component.output_types(clinical_evidence=dict[str, Any])
    async def run_async(
        self,
        service_date: str,
        hopi: str,
        denial: DenialEnhanced | dict[str, Any],
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Extract HOPI evidence using the DS-style output contract."""
        claim_id, denial_summary = _denial_to_prompt_context(denial)
        user_prompt = self.prompt_builder.run(
            claim_id=claim_id,
            service_date=service_date,
            denial_summary=denial_summary,
            hopi=hopi or "",
        )
        messages = [
            ChatMessage.from_system(self._system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]
        parsed = await run_pydantic_chat_async(
            generator=self.llm_generator,
            messages=messages,
            output_model=_ClinicalNarrativeOutput,
            temperature=temperature,
            max_tokens=self.max_tokens,
        )
        return {"clinical_evidence": parsed.model_dump()}


@component
class PhysicalExamEnhancedAgentNode:
    """Extracts enhanced physical exam evidence."""

    def __init__(
        self,
        llm_generator: RetryableChatGenerator | None = None,
    ) -> None:
        """Initialize the physical exam enhanced analyzer."""
        self.llm_generator = llm_generator or _build_retry_generator(
            _ClinicalNarrativeOutput
        )
        prompts = PhysicalExamEnhancedPrompts()
        self._system = prompts.system
        self.prompt_builder = PromptBuilder(template=prompts.user_template)
        self.max_tokens = 32000

    @component.output_types(clinical_evidence=dict[str, Any])
    def run(
        self,
        service_date: str,
        phys_ex: str,
        denial: DenialEnhanced | dict[str, Any],
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Run sync variant (unsupported)."""
        raise NotImplementedError(
            "PhysicalExamEnhancedAgentNode only supports async execution. "
            "Use run_async()."
        )

    @component.output_types(clinical_evidence=dict[str, Any])
    async def run_async(
        self,
        service_date: str,
        phys_ex: str,
        denial: DenialEnhanced | dict[str, Any],
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Extract physical exam evidence using the DS-style output contract."""
        claim_id, denial_summary = _denial_to_prompt_context(denial)
        user_prompt = self.prompt_builder.run(
            claim_id=claim_id,
            service_date=service_date,
            denial_summary=denial_summary,
            phys_ex=phys_ex or "",
        )
        messages = [
            ChatMessage.from_system(self._system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]
        parsed = await run_pydantic_chat_async(
            generator=self.llm_generator,
            messages=messages,
            output_model=_ClinicalNarrativeOutput,
            temperature=temperature,
            max_tokens=self.max_tokens,
        )
        return {"clinical_evidence": parsed.model_dump()}


@component
class DapEnhancedAgentNode:
    """Extracts enhanced DAP evidence."""

    def __init__(
        self,
        llm_generator: RetryableChatGenerator | None = None,
    ) -> None:
        """Initialize the DAP enhanced analyzer."""
        self.llm_generator = llm_generator or _build_retry_generator(
            _ClinicalNarrativeOutput
        )
        prompts = DapEnhancedPrompts()
        self._system = prompts.system
        self.prompt_builder = PromptBuilder(template=prompts.user_template)
        self.max_tokens = 32000

    @component.output_types(clinical_evidence=dict[str, Any])
    def run(
        self,
        service_date: str,
        dap: str,
        denial: DenialEnhanced | dict[str, Any],
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Run sync variant (unsupported)."""
        raise NotImplementedError(
            "DapEnhancedAgentNode only supports async execution. Use run_async()."
        )

    @component.output_types(clinical_evidence=dict[str, Any])
    async def run_async(
        self,
        service_date: str,
        dap: str,
        denial: DenialEnhanced | dict[str, Any],
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Extract DAP evidence using the DS-style output contract."""
        claim_id, denial_summary = _denial_to_prompt_context(denial)
        user_prompt = self.prompt_builder.run(
            claim_id=claim_id,
            service_date=service_date,
            denial_summary=denial_summary,
            dap=dap or "",
        )
        messages = [
            ChatMessage.from_system(self._system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]
        parsed = await run_pydantic_chat_async(
            generator=self.llm_generator,
            messages=messages,
            output_model=_ClinicalNarrativeOutput,
            temperature=temperature,
            max_tokens=self.max_tokens,
        )
        return {"clinical_evidence": parsed.model_dump()}


@component
class OrdersEnhancedAgentNode:
    """Extracts enhanced orders evidence."""

    def __init__(
        self,
        llm_generator: RetryableChatGenerator | None = None,
    ) -> None:
        """Initialize the orders enhanced analyzer."""
        self.llm_generator = llm_generator or _build_retry_generator(
            _ClinicalNarrativeOutput
        )
        prompts = OrdersEnhancedPrompts()
        self._system = prompts.system
        self.prompt_builder = PromptBuilder(template=prompts.user_template)
        self.max_tokens = 32000

    @component.output_types(clinical_evidence=dict[str, Any])
    def run(
        self,
        service_date: str,
        orders: str,
        denial: DenialEnhanced | dict[str, Any],
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Run sync variant (unsupported)."""
        raise NotImplementedError(
            "OrdersEnhancedAgentNode only supports async execution. Use run_async()."
        )

    @component.output_types(clinical_evidence=dict[str, Any])
    async def run_async(
        self,
        service_date: str,
        orders: str,
        denial: DenialEnhanced | dict[str, Any],
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Extract orders evidence using the DS-style output contract."""
        claim_id, denial_summary = _denial_to_prompt_context(denial)
        user_prompt = self.prompt_builder.run(
            claim_id=claim_id,
            service_date=service_date,
            denial_summary=denial_summary,
            orders=orders or "",
        )
        messages = [
            ChatMessage.from_system(self._system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]
        parsed = await run_pydantic_chat_async(
            generator=self.llm_generator,
            messages=messages,
            output_model=_ClinicalNarrativeOutput,
            temperature=temperature,
            max_tokens=self.max_tokens,
        )
        return {"clinical_evidence": parsed.model_dump()}


@component
class ClinicalNotesEnhancedAgentNode:
    """Extracts enhanced clinical notes evidence."""

    def __init__(
        self,
        llm_generator: RetryableChatGenerator | None = None,
    ) -> None:
        """Initialize the clinical notes enhanced analyzer."""
        self.llm_generator = llm_generator or _build_retry_generator(
            _ClinicalNarrativeOutput
        )
        prompts = ClinicalNotesEnhancedPrompts()
        self._system = prompts.system
        self.prompt_builder = PromptBuilder(template=prompts.user_template)
        self.max_tokens = 32000

    @component.output_types(clinical_evidence=dict[str, Any])
    def run(
        self,
        service_date: str,
        clinical_notes: str,
        denial: DenialEnhanced | dict[str, Any],
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Run sync variant (unsupported)."""
        raise NotImplementedError(
            "ClinicalNotesEnhancedAgentNode only supports async execution."
            " Use run_async()."
        )

    @component.output_types(clinical_evidence=dict[str, Any])
    async def run_async(
        self,
        service_date: str,
        clinical_notes: str,
        denial: DenialEnhanced | dict[str, Any],
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Extract clinical notes evidence using the DS-style output contract."""
        claim_id, denial_summary = _denial_to_prompt_context(denial)
        user_prompt = self.prompt_builder.run(
            claim_id=claim_id,
            service_date=service_date,
            denial_summary=denial_summary,
            clinical_notes=clinical_notes or "",
        )
        messages = [
            ChatMessage.from_system(self._system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]
        parsed = await run_pydantic_chat_async(
            generator=self.llm_generator,
            messages=messages,
            output_model=_ClinicalNarrativeOutput,
            temperature=temperature,
            max_tokens=self.max_tokens,
        )
        return {"clinical_evidence": parsed.model_dump()}

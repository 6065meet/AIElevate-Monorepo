"""Physical exam clinical evidence analyzer node.

This module isolates the physical-exam-specific prompt binding and source
tagging while reusing the common denial parsing and structured LLM execution
shared with the other clinical evidence analyzers.
"""

from typing import Any

from haystack.components.builders import PromptBuilder

from app.components.llm.thinking_budget_generator import TwoStepToolThinkGenerator
from app.models.clinical_evidence import ClinicalEvidenceBundle
from app.models.denial import Denial
from app.observability import described_component as component
from app.pipelines.process_single_claim.prompts.clinical_evidence import (
    PhysicalExamPrompts,
)

from .common import _run_clinical_evidence_analysis, _validate_common_inputs

_physical_exam_prompts = PhysicalExamPrompts()


@component
class PhysicalExamAgentNode:
    """Analyze physical exam findings for denial support."""

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the analyzer with a prompt builder and LLM generator."""
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(
            template=_physical_exam_prompts.user_template
        )

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    def run(
        self,
        service_date: str,
        phys_ex: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 160,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Raise because this component only supports async execution."""
        raise NotImplementedError(
            "PhysicalExamAgentNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    async def run_async(
        self,
        service_date: str,
        phys_ex: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 160,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Analyze physical exam data for evidence relevant to denied lines."""
        _validate_common_inputs(
            service_date=service_date,
            field_name="phys_ex",
            field_value=phys_ex,
            denial=denial,
        )
        return await _run_clinical_evidence_analysis(
            llm_generator=self.llm_generator,
            prompt_builder=self.prompt_builder,
            system_prompt=_physical_exam_prompts.system,
            service_date=service_date,
            denial=denial,
            content_field_name="phys_ex",
            content_value=phys_ex,
            source="physical_exam",
            think_budget=think_budget,
            temperature=temperature,
            empty_result_message="Physical exam agent returned empty result",
            failure_prefix="Physical exam analysis failed",
        )

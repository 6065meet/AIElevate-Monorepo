"""DAP clinical evidence analyzer node.

This module owns the diagnosis/assessment/plan analyzer wiring. The repeated
denial extraction, prompt rendering, and structured response normalization are
shared through `common.py`.
"""

from typing import Any

from haystack.components.builders import PromptBuilder

from app.components.llm.thinking_budget_generator import TwoStepToolThinkGenerator
from app.models.clinical_evidence import ClinicalEvidenceBundle
from app.models.denial import Denial
from app.observability import described_component as component
from app.pipelines.process_single_claim.prompts.clinical_evidence import DapPrompts

from .common import _run_clinical_evidence_analysis, _validate_common_inputs

_dap_prompts = DapPrompts()


@component
class DapAgentNode:
    """Analyze diagnosis, assessment, and plan notes for denial support."""

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the analyzer with a prompt builder and LLM generator."""
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(template=_dap_prompts.user_template)

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    def run(
        self,
        service_date: str,
        dap: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 160,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Raise because this component only supports async execution."""
        raise NotImplementedError(
            "DapAgentNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    async def run_async(
        self,
        service_date: str,
        dap: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 160,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Analyze DAP data for evidence relevant to denied service lines."""
        _validate_common_inputs(
            service_date=service_date,
            field_name="dap",
            field_value=dap,
            denial=denial,
        )
        return await _run_clinical_evidence_analysis(
            llm_generator=self.llm_generator,
            prompt_builder=self.prompt_builder,
            system_prompt=_dap_prompts.system,
            service_date=service_date,
            denial=denial,
            content_field_name="dap",
            content_value=dap,
            source="dap",
            think_budget=think_budget,
            temperature=temperature,
            empty_result_message="DAP agent returned empty result",
            failure_prefix="DAP analysis failed",
        )

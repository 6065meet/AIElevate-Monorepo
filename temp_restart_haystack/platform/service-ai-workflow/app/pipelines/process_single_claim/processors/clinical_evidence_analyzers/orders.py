"""Orders clinical evidence analyzer node.

This module isolates the orders-specific prompt and source wiring while relying
on the shared structured analysis helper for the repeated LLM interaction and
denial normalization logic.
"""

from typing import Any

from haystack.components.builders import PromptBuilder

from app.components.llm.thinking_budget_generator import TwoStepToolThinkGenerator
from app.models.clinical_evidence import ClinicalEvidenceBundle
from app.models.denial import Denial
from app.observability import described_component as component
from app.pipelines.process_single_claim.prompts.clinical_evidence import (
    OrdersPrompts,
)

from .common import _run_clinical_evidence_analysis, _validate_common_inputs

_orders_prompts = OrdersPrompts()


@component
class OrdersAgentNode:
    """Analyze orders history for denial support."""

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the analyzer with a prompt builder and LLM generator."""
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(template=_orders_prompts.user_template)

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    def run(
        self,
        service_date: str,
        orders: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 160,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Raise because this component only supports async execution."""
        raise NotImplementedError(
            "OrdersAgentNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(clinical_evidence=ClinicalEvidenceBundle)
    async def run_async(
        self,
        service_date: str,
        orders: str,
        denial: Denial | dict[str, Any],
        think_budget: int = 160,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Analyze orders data for evidence relevant to denied service lines."""
        _validate_common_inputs(
            service_date=service_date,
            field_name="orders",
            field_value=orders,
            denial=denial,
        )
        return await _run_clinical_evidence_analysis(
            llm_generator=self.llm_generator,
            prompt_builder=self.prompt_builder,
            system_prompt=_orders_prompts.system,
            service_date=service_date,
            denial=denial,
            content_field_name="orders",
            content_value=orders,
            source="orders",
            think_budget=think_budget,
            temperature=temperature,
            empty_result_message="Orders agent returned empty result",
            failure_prefix="Orders analysis failed",
        )

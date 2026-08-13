"""Processor components for service line remediation analysis."""

import json
from typing import Any

from haystack.components.builders import PromptBuilder
from haystack.dataclasses import ChatMessage

from app.components.llm.thinking_budget_generator import TwoStepToolThinkGenerator
from app.models.clinical_evidence import MergedClinicalContext, ServiceLineEvidence
from app.models.denial import Denial, DeniedServiceLine
from app.models.service_line import LeadServiceLineAnalysis, ServiceLineOutput
from app.observability import described_component as component
from app.pipelines.process_single_claim.prompts.service_line import (
    FormatServiceLinePrompts,
    LeadServiceLinePrompts,
)

# Load prompts
_lead_prompts = LeadServiceLinePrompts()
_format_prompts = FormatServiceLinePrompts()


def _render_evidence_for_line(
    line_id: str,
    clinical_context: MergedClinicalContext,
) -> str:
    """Render structured clinical evidence for a single service line.

    Filters clinical evidence to only include evidence for the specified
    service line ID and formats it as human-readable text blocks.

    Args:
        line_id: The service line ID to filter evidence for.
        clinical_context: The merged clinical context containing all evidence.

    Returns:
        Formatted text block of evidence for this service line, or a message
        indicating no evidence was found.

    """
    evidence_for_line: list[ServiceLineEvidence] = [
        ev for ev in clinical_context.service_line_evidence if ev.svc_line_id == line_id
    ]

    if not evidence_for_line:
        return "No structured clinical evidence was mapped to this service line."

    blocks: list[str] = []
    for ev in evidence_for_line:
        loc = ev.note_location
        loc_str = (
            f"source={loc.source}, encounter_id={loc.encounter_id}, "
            f"date={loc.date}, section={loc.section}"
            if loc is not None
            else "n/a"
        )
        dx_str = ", ".join(ev.dx_codes) if ev.dx_codes else "n/a"
        blocks.append(
            f"- svc_line_id: {ev.svc_line_id}\n"
            f"  CPT: {ev.cpt or 'n/a'}\n"
            f"  DX: {dx_str}\n"
            f"  supports_service: {ev.supports_service}\n"
            f"  supports_appeal: {ev.supports_appeal}\n"
            f"  policy_criterion: {ev.policy_criterion or 'n/a'}\n"
            f"  location: {loc_str}\n"
            f"  clinical_snippet: {ev.clinical_snippet}"
        )

    return "\n\n".join(blocks)


@component
class LeadServiceLineAgentNode:
    """Node that analyzes a denied service line to produce narrative recommendations.

    Uses the lead medical coder persona to analyze a specific denied service line
    in the context of the full claim and available clinical evidence, producing
    a narrative analysis and recommendations.
    """

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the lead service line agent node.

        Args:
            llm_generator: Optional TwoStepToolThinkGenerator instance.
                          If not provided, a new instance will be created.

        """
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(template=_lead_prompts.user_template)

    @component.output_types(analysis=LeadServiceLineAnalysis)
    def run(
        self,
        denial: Denial | dict[str, Any],
        denied_service_line: DeniedServiceLine | dict[str, Any],
        clinical_context: MergedClinicalContext | dict[str, Any],
        think_budget: int = 256,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Analyze a denied service line and produce narrative recommendations.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "ServiceLineProcessingOrchestratorNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(analysis=LeadServiceLineAnalysis)
    async def run_async(
        self,
        denial: Denial | dict[str, Any],
        denied_service_line: DeniedServiceLine | dict[str, Any],
        clinical_context: MergedClinicalContext | dict[str, Any],
        think_budget: int = 256,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Analyze a denied service line and produce narrative recommendations.

        Args:
            denial: The structured denial object for the full claim.
            denied_service_line: The specific service line to analyze.
            clinical_context: Merged clinical evidence for this claim.
            think_budget: Token budget for thinking phase. Defaults to 256.
            temperature: LLM temperature. Defaults to 0.0.

        Returns:
            Dictionary containing LeadServiceLineAnalysis under "analysis" key.

        Raises:
            ValueError: If inputs are invalid.

        """
        # Extract data from denial
        claim_id = getattr(denial, "claim_id", None)
        if claim_id is None and isinstance(denial, dict):
            claim_id = denial.get("claim_id")

        claims_info = getattr(denial, "claims_info", "") or ""
        if isinstance(denial, dict):
            claims_info = denial.get("claims_info", "") or ""

        # Extract svc_line_id
        svc_line_id = getattr(denied_service_line, "svc_line_id", None)
        if svc_line_id is None and isinstance(denied_service_line, dict):
            svc_line_id = denied_service_line.get("svc_line_id")

        # Serialize denied service line for display
        if hasattr(denied_service_line, "model_dump_json"):
            denied_service_line_json = denied_service_line.model_dump_json(
                indent=2, ensure_ascii=False
            )
        else:
            denied_service_line_json = json.dumps(
                denied_service_line, indent=2, ensure_ascii=False
            )

        # Render clinical evidence for this service line
        clinical_evidence_text = _render_evidence_for_line(
            svc_line_id, clinical_context
        )

        # Get overall clinical summary
        overall_clinical_summary = getattr(
            clinical_context, "overall_clinical_summary", None
        )
        if overall_clinical_summary is None and isinstance(clinical_context, dict):
            overall_clinical_summary = clinical_context.get("overall_clinical_summary")
        overall_clinical_summary = (
            overall_clinical_summary or "No overall clinical summary provided."
        )

        # Build user prompt
        user_prompt = self.prompt_builder.run(
            claim_id=claim_id,
            claims_info=claims_info,
            denied_service_line_json=denied_service_line_json,
            clinical_evidence_text=clinical_evidence_text,
            overall_clinical_summary=overall_clinical_summary,
        )

        # Create messages for LLM
        messages = [
            ChatMessage.from_system(_lead_prompts.system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]

        # Get schema for structured output
        schema = LeadServiceLineAnalysis.model_json_schema()

        result = await self.llm_generator.run_async(
            messages=messages,
            schema=schema,
            think_budget=think_budget,
            temperature=temperature,
        )

        # Extract and validate response
        response_data = result.get("parsed_result")
        if not response_data:
            raise ValueError("Lead service line agent returned empty response")

        # Create LeadServiceLineAnalysis from parsed result
        if isinstance(response_data, dict):
            analysis = LeadServiceLineAnalysis(**response_data)
        else:
            analysis = response_data

        return {"analysis": analysis}


@component
class FormatServiceLineAgentNode:
    """Node that converts lead analysis into structured ServiceLineOutput.

    Takes the narrative analysis from the lead agent and the raw denied
    service line JSON and produces a strictly structured output object
    suitable for downstream processing (validation, appeal prep, etc.).
    """

    def __init__(
        self,
        llm_generator: TwoStepToolThinkGenerator | None = None,
    ) -> None:
        """Initialize the format service line agent node.

        Args:
            llm_generator: Optional TwoStepToolThinkGenerator instance.
                          If not provided, a new instance will be created.

        """
        self.llm_generator = llm_generator or TwoStepToolThinkGenerator()
        self.prompt_builder = PromptBuilder(template=_format_prompts.user_template)

    @component.output_types(service_line_output=ServiceLineOutput)
    def run(
        self,
        denied_service_line_json: str,
        lead_analysis: LeadServiceLineAnalysis | dict[str, Any] | str,
        think_budget: int = 256,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Format lead analysis into structured ServiceLineOutput.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "ServiceLineProcessingOrchestratorNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(service_line_output=ServiceLineOutput)
    async def run_async(
        self,
        denied_service_line_json: str,
        lead_analysis: LeadServiceLineAnalysis | dict[str, Any] | str,
        think_budget: int = 256,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Format lead analysis into structured ServiceLineOutput.

        Args:
            denied_service_line_json: JSON string of the denied service line.
            lead_analysis: The narrative analysis from the lead agent.
            think_budget: Token budget for thinking phase. Defaults to 256.
            temperature: LLM temperature. Defaults to 0.0.

        Returns:
            Dictionary containing ServiceLineOutput under "service_line_output" key.

        Raises:
            ValueError: If inputs are invalid.

        """
        # Extract text from analysis
        if isinstance(lead_analysis, LeadServiceLineAnalysis):
            lead_text = lead_analysis.text
        elif isinstance(lead_analysis, dict):
            lead_text = lead_analysis.get("text", str(lead_analysis))
        else:
            lead_text = str(lead_analysis)

        # Build user prompt
        user_prompt = self.prompt_builder.run(
            denied_service_line_json=denied_service_line_json,
            lead_agent_analysis_text=lead_text,
        )

        # Create messages for LLM
        messages = [
            ChatMessage.from_system(_format_prompts.system),
            ChatMessage.from_user(user_prompt["prompt"]),
        ]

        # Get schema for structured output
        schema = ServiceLineOutput.model_json_schema()

        result = await self.llm_generator.run_async(
            messages=messages,
            schema=schema,
            think_budget=think_budget,
            temperature=temperature,
        )

        # Extract and validate response
        response_data = result.get("parsed_result")
        if not response_data:
            raise ValueError("Format service line agent returned empty response")

        # Create ServiceLineOutput from parsed result
        if isinstance(response_data, dict):
            service_line_output = ServiceLineOutput(**response_data)
        else:
            service_line_output = response_data

        return {"service_line_output": service_line_output}

"""Orchestrator component for all service lines in a claim (parallel processing)."""

import json
from datetime import datetime, timezone
from typing import Any

from haystack import AsyncPipeline, super_component
from haystack.components.joiners import ListJoiner

from app.components.processors.process_single_claim.coverage_analysis import (
    CoverageAnalysisNode,
)
from app.components.processors.process_single_claim.service_line_agents import (
    FormatServiceLineAgentNode,
    LeadServiceLineAgentNode,
)
from app.models.clinical_evidence import MergedClinicalContext
from app.models.denial import Denial
from app.models.service_line import ServiceLineOutput
from app.observability import described_component as component


@super_component
class ServiceLineRemediationPipeline:
    """SuperComponent that processes a single denied service line end-to-end.

    This pipeline:
    1. Analyzes the service line with the lead agent
    2. Formats the analysis with the formatter agent
    3. Analyzes medical policy coverage via PolicyBot
    4. Post-processes with timestamps and ID population
    5. Returns the modified service_line_output dict

    Designed to be instantiated multiple times in parallel by the orchestrator.

    Inputs:
        denial: Denial | dict[str, Any] - The structured denial object
        denied_service_line: Any - The specific service line to analyze
        denied_service_line_json: str - JSON representation of the service line
        clinical_context: MergedClinicalContext - Merged clinical evidence
        payer_name: str - Payer name from claim
        payer_alias: str | None - Optional payer alias from claim
        claim_id: str | None - The claim ID for post-processing
        svc_line_id: str | None - The service line ID for post-processing
        lead_think_budget: int - Token budget for lead agent
        format_think_budget: int - Token budget for format agent
        coverage_think_budget: int - Token budget for coverage analysis payer mapper
        temperature: float - LLM temperature

    Outputs:
        output: dict[str, Any] - The processed service line with timestamps, IDs, and coverage analysis
    """  # noqa: E501

    def __init__(self) -> None:
        """Initialize the single service line remediation pipeline."""
        self.pipeline = AsyncPipeline()

        self.input_mapping = {
            "lead_think_budget": ["lead_agent.think_budget"],
            "format_think_budget": ["formatter_agent.think_budget"],
            "coverage_think_budget": ["coverage_analysis.think_budget"],
            "denial": ["lead_agent.denial"],
            "denied_service_line_json": ["formatter_agent.denied_service_line_json"],
            "denied_service_line": [
                "lead_agent.denied_service_line",
                "coverage_analysis.denied_service_line",
            ],
            "clinical_context": ["lead_agent.clinical_context"],
            "payer_name": ["coverage_analysis.payer_name"],
            "payer_alias": ["coverage_analysis.payer_alias"],
            "temperature": [
                "lead_agent.temperature",
                "formatter_agent.temperature",
                "coverage_analysis.temperature",
            ],
            # ✅ route IDs into post-processor
            "claim_id": ["post_processor.claim_id"],
            "svc_line_id": ["post_processor.svc_line_id"],
        }

        # ✅ expose a stable output name from an internal socket
        self.output_mapping = {
            "post_processor.result": "output",
        }

        self.pipeline.add_component("lead_agent", LeadServiceLineAgentNode())
        self.pipeline.add_component("formatter_agent", FormatServiceLineAgentNode())
        self.pipeline.add_component("coverage_analysis", CoverageAnalysisNode())
        self.pipeline.add_component(
            "post_processor", _PostProcessServiceLineComponent()
        )

        self.pipeline.connect("lead_agent.analysis", "formatter_agent.lead_analysis")
        self.pipeline.connect(
            "formatter_agent.service_line_output", "post_processor.service_line_output"
        )
        self.pipeline.connect("coverage_analysis.coverage", "post_processor.coverage")


@component
class ServiceLineProcessingOrchestratorNode:
    """Orchestrator that processes all denied service lines in parallel.

    This component dynamically creates ServiceLineRemediationPipeline instances
    for each denied service line and runs them concurrently via AsyncPipeline.
    Results are collected and returned as a list.
    """

    def __init__(self) -> None:
        """Initialize the service line orchestrator."""
        pass

    @component.output_types(service_lines_results=list[dict[str, Any]])
    def run(
        self,
        denial: Denial | dict[str, Any],
        clinical_context: MergedClinicalContext | dict[str, Any],
        claim: dict[str, Any] | None = None,
        lead_think_budget: int = 512,
        format_think_budget: int = 256,
        coverage_think_budget: int = 256,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Process all denied service lines in parallel.

        This component only supports async execution. Use run_async() instead.
        """
        raise NotImplementedError(
            "ServiceLineProcessingOrchestratorNode only supports async execution. "
            "Use run_async() or add this component to an async pipeline."
        )

    @component.output_types(service_lines_results=list[dict[str, Any]])
    async def run_async(
        self,
        denial: Denial | dict[str, Any],
        clinical_context: MergedClinicalContext | dict[str, Any],
        claim: dict[str, Any] | None = None,
        lead_think_budget: int = 512,
        format_think_budget: int = 256,
        coverage_think_budget: int = 256,
        temperature: float = 0.0,
    ) -> dict[str, Any]:
        """Async variant to process all denied service lines in parallel.

        Args:
            denial: The denial object containing denied_service_lines.
            clinical_context: The merged clinical evidence for the claim.
            claim: Optional dictionary for storing intermediate results.
            lead_think_budget: Token budget for lead agents. Defaults to 512.
            format_think_budget: Token budget for format agents. Defaults to 256.
            coverage_think_budget: Token budget for coverage analysis. Defaults to 256.
            temperature: LLM temperature. Defaults to 0.0.

        Returns:
            Dictionary with "service_lines_results" containing list of ServiceLineOutput
            dicts (one per denied service line, with timestamps, IDs, and coverage analysis populated).

        """  # noqa: E501
        # Extract denied service lines
        denied_service_lines = getattr(denial, "denied_service_lines", [])
        if isinstance(denial, dict):
            denied_service_lines = denial.get("denied_service_lines", [])

        if not denied_service_lines:
            return {"service_lines_results": []}

        if hasattr(denial, "model_dump"):
            denial = denial.model_dump()

        claim_id = getattr(denial, "claim_id", None)
        if isinstance(denial, dict):
            claim_id = denial.get("claim_id")

        # Extract payer info from working memory
        claim = claim or {}
        payer_name = (
            claim.get("claim", {}).get("loop2000b", {}).get("payer", {}).get("name", "")
        )
        payer_alias = (
            claim.get("claim", {})
            .get("loop2000b", {})
            .get("payer", {})
            .get("alias_name", "")
        )

        pipeline = AsyncPipeline()

        pipeline.add_component("joiner", ListJoiner(list[dict[str, Any]]))

        pipeline_input: dict[str, Any] = {}

        for i, denied_service_line in enumerate(denied_service_lines):
            svc_line_id = getattr(denied_service_line, "svc_line_id", f"line_{i}")
            if isinstance(denied_service_line, dict):
                svc_line_id = denied_service_line.get("svc_line_id", f"line_{i}")

            if hasattr(denied_service_line, "model_dump_json"):
                dsl_json = denied_service_line.model_dump_json(ensure_ascii=False)
            else:
                dsl_json = json.dumps(denied_service_line, ensure_ascii=False)

            slrp_name = f"remediation_{i}"
            wrap_name = f"wrap_{i}"

            pipeline.add_component(slrp_name, ServiceLineRemediationPipeline())
            pipeline.add_component(wrap_name, _WrapInList())

            # connect branch → wrapper → joiner
            pipeline.connect(f"{slrp_name}.output", f"{wrap_name}.value")
            pipeline.connect(f"{wrap_name}.values", "joiner")

            pipeline_input[slrp_name] = {
                "denial": denial,
                "denied_service_line": denied_service_line,
                "denied_service_line_json": dsl_json,
                "clinical_context": clinical_context,
                "payer_name": payer_name,
                "payer_alias": payer_alias,
                "lead_think_budget": lead_think_budget,
                "format_think_budget": format_think_budget,
                "coverage_think_budget": coverage_think_budget,
                "temperature": temperature,
                "claim_id": claim_id,
                "svc_line_id": svc_line_id,
            }

        result = await pipeline.run_async(pipeline_input)
        return {"service_lines_results": result["joiner"]["values"]}


@component
class _PostProcessServiceLineComponent:
    """Internal component that post-processes a service line with timestamps and ID population.

    This component:
    1. Merges coverage analysis into the service line output
    2. Sets timestamp on the ServiceLineOutput object
    3. Populates claim_id and svc_line_id on the output
    4. Returns the modified output dict
    """  # noqa: E501

    def __init__(self) -> None:
        """Initialize the post-processor component."""
        pass

    @component.output_types(result=dict[str, Any])
    def run(
        self,
        service_line_output: ServiceLineOutput | dict[str, Any],
        coverage: Any | None = None,
        claim_id: str | None = None,
        svc_line_id: str | None = None,
    ) -> dict[str, Any]:
        """Post-process service line output.

        Args:
            service_line_output: The structured output from the formatter agent.
            coverage: The coverage analysis from the coverage analysis node.
            claim_id: The claim ID to populate in the output.
            svc_line_id: The service line ID to populate in the output.

        Returns:
            Dictionary with "result" containing the modified service_line_output.

        """
        return self._post_process(
            service_line_output=service_line_output,
            coverage=coverage,
            claim_id=claim_id,
            svc_line_id=svc_line_id,
        )

    @component.output_types(result=dict[str, Any])
    async def run_async(
        self,
        service_line_output: ServiceLineOutput | dict[str, Any],
        coverage: Any | None = None,
        claim_id: str | None = None,
        svc_line_id: str | None = None,
    ) -> dict[str, Any]:
        """Async variant to post-process service line output.

        Args:
            service_line_output: The structured output from the formatter agent.
            coverage: The coverage analysis from the coverage analysis node.
            claim_id: The claim ID to populate in the output.
            svc_line_id: The service line ID to populate in the output.

        Returns:
            Dictionary with "result" containing the modified service_line_output.

        """
        return self._post_process(
            service_line_output=service_line_output,
            coverage=coverage,
            claim_id=claim_id,
            svc_line_id=svc_line_id,
        )

    @staticmethod
    def _post_process(
        service_line_output: ServiceLineOutput | dict[str, Any],
        coverage: Any | None = None,
        claim_id: str | None = None,
        svc_line_id: str | None = None,
    ) -> dict[str, Any]:
        """Post-processing service line output.

        Args:
            service_line_output: The structured output from the formatter agent.
            coverage: The coverage analysis from the coverage analysis node.
            claim_id: The claim ID to populate in the output.
            svc_line_id: The service line ID to populate in the output.

        Returns:
            Dictionary with "result" containing the modified service_line_output.

        """
        # Convert ServiceLineOutput to dict and modify directly
        if hasattr(service_line_output, "model_dump"):
            output_dict = service_line_output.model_dump()
        else:
            output_dict = dict(service_line_output)

        # Merge coverage analysis into output if provided
        if coverage is not None:
            if hasattr(coverage, "model_dump"):
                output_dict["coverage"] = coverage.model_dump()
            else:
                output_dict["coverage"] = dict(coverage)

        # Set timestamp on the output
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        output_dict["created_at"] = timestamp

        # Ensure IDs are populated in case the model omitted or altered them
        if claim_id:
            output_dict["claim_id"] = claim_id
        if svc_line_id:
            output_dict["svc_line_id"] = svc_line_id

        return {"result": output_dict}


@component
class _WrapInList:
    @component.output_types(values=list[dict[str, Any]])
    def run(self, value: dict[str, Any]) -> dict[str, Any]:
        return {"values": [value]}

    @component.output_types(values=list[dict[str, Any]])
    async def run_async(self, value: dict[str, Any]) -> dict[str, Any]:
        return {"values": [value]}

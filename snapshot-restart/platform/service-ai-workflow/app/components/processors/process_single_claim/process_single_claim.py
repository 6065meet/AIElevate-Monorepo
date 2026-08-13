"""End-to-end claim remediation supercomponent pipeline."""

from typing import Any

from haystack import AsyncPipeline, super_component

from app.components.gateways.claim import ClaimRetrieverNode, SaveProcessedClaimNode
from app.components.processors.process_single_claim.claim_transform import (
    ClaimFormatterNode,
)
from app.components.processors.process_single_claim.clinical_evidence_orchestrator import (  # noqa E501
    ClinicalEvidenceOrchestratorNode,
)
from app.components.processors.process_single_claim.code_validation import (
    CodeSearchAndValidationPipeline,
)
from app.components.processors.process_single_claim.denial_synthesizer import (
    DenialSynthesizerNode,
)
from app.components.processors.process_single_claim.frontend_transform import (
    FrontendTransformNode,
)
from app.components.processors.process_single_claim.kpi_calculator import (
    KPICalculatorNode,
)
from app.components.processors.process_single_claim.recommendation_agents import (
    FinalServiceLineRecommendationsAgentNode,
    RecToFrontendAgentNode,
    Update837AgentNode,
)
from app.components.processors.process_single_claim.service_line_orchestrator import (
    ServiceLineProcessingOrchestratorNode,
)


@super_component
class ProcessSingleClaimPipeline:
    """SuperComponent that orchestrates the complete claim remediation workflow.

    This pipeline coordinates all stages of claim processing:
    1. Claim retrieval with org isolation
    2. Denial analysis
    3. Parallel clinical evidence analysis (HOPI, PE, DAP, Orders)
    4. Service line remediation (parallel per line)
    5. Final recommendations, 837 update, frontend summary (parallel)
    6. Code validation and enrichment
    7. Frontend transformation
    8. KPI calculation (accounts receivable, revenue recollection rate)
    9. Persistence to data service

    Data flows through multiple stages with strategic parallelization
    for efficiency while maintaining data dependencies.

    Inputs:
        claim_id: Claim identifier
        organization_id: Organization identifier for multi-tenant isolation

    Outputs:
        save_result: Data service save result with doc_id and status
    """

    def __init__(self) -> None:
        """Initialize the process single claim pipeline."""
        self.pipeline = AsyncPipeline()

        # ====================================================================
        # OUTPUT MAPPING: Expose terminal node outputs to parent pipelines
        # ====================================================================
        # Without explicit output_mapping, super_component outputs are NOT
        # accessible to parent pipelines. This maps internal component outputs
        # to stable external output names.
        self.output_mapping = {
            "save_processed_claim.save_result": "save_result",
            "frontend_transform.frontend_output": "frontend_output",
        }

        # ====================================================================
        # STAGE 1: Claim Retrieval & Formatting
        # ====================================================================
        self.pipeline.add_component("claim_retriever", ClaimRetrieverNode())
        self.pipeline.add_component("claim_formatter", ClaimFormatterNode())

        # Wire: claim_retriever → claim_formatter
        self.pipeline.connect("claim_retriever.claim", "claim_formatter.claim")
        self.pipeline.connect(
            "claim_retriever.organization_id", "claim_formatter.organization_id"
        )

        # ====================================================================
        # STAGE 2: Denial Synthesis
        # ====================================================================
        self.pipeline.add_component("denial_synthesizer", DenialSynthesizerNode())

        # Wire: claim_id and service_lines to denial_synthesizer
        self.pipeline.connect("claim_retriever.claim_id", "denial_synthesizer.claim_id")
        self.pipeline.connect(
            "claim_formatter.service_lines", "denial_synthesizer.service_lines"
        )

        # ====================================================================
        # STAGE 2 & 3: Clinical Evidence Analysis (Parallel) →  Merge
        # ====================================================================
        # ClinicalEvidenceOrchestratorNode is a supercomponent that internally
        # handles the 4 analyzers in parallel and merges their results.
        self.pipeline.add_component(
            "clinical_evidence_orchestrator",
            ClinicalEvidenceOrchestratorNode(),
        )

        # Wire minimal clinical inputs + denial to the orchestrator
        self.pipeline.connect(
            "claim_formatter.service_date",
            "clinical_evidence_orchestrator.service_date",
        )
        self.pipeline.connect(
            "claim_formatter.hopi",
            "clinical_evidence_orchestrator.hopi",
        )
        self.pipeline.connect(
            "claim_formatter.phys_ex",
            "clinical_evidence_orchestrator.phys_ex",
        )
        self.pipeline.connect(
            "claim_formatter.dap",
            "clinical_evidence_orchestrator.dap",
        )
        self.pipeline.connect(
            "claim_formatter.orders",
            "clinical_evidence_orchestrator.orders",
        )
        self.pipeline.connect(
            "denial_synthesizer.denial",
            "clinical_evidence_orchestrator.denial",
        )

        # ====================================================================
        # STAGE 4: Service Line Remediation (Parallel per line)
        # ====================================================================
        self.pipeline.add_component(
            "service_line_orchestrator",
            ServiceLineProcessingOrchestratorNode(),
        )

        # Wire: denial + clinical_context + payer context → service_line_orchestrator
        self.pipeline.connect(
            "denial_synthesizer.denial",
            "service_line_orchestrator.denial",
        )
        self.pipeline.connect(
            "clinical_evidence_orchestrator.merged_context",
            "service_line_orchestrator.clinical_context",
        )
        self.pipeline.connect(
            "claim_formatter.payer_name",
            "service_line_orchestrator.payer_name",
        )
        self.pipeline.connect(
            "claim_formatter.payer_alias",
            "service_line_orchestrator.payer_alias",
        )

        # ====================================================================
        # STAGE 5: Recommendation Paths (Sequential + Parallel)
        # ====================================================================
        # 1) Final structured recommendations (sequential)
        self.pipeline.add_component(
            "final_recommendations_agent",
            FinalServiceLineRecommendationsAgentNode(),
        )
        self.pipeline.connect(
            "service_line_orchestrator.service_lines_results",
            "final_recommendations_agent.service_line_data",
        )

        # 2) Update 837 (depends on final_recs output)
        self.pipeline.add_component(
            "update_837_agent",
            Update837AgentNode(),
        )
        self.pipeline.connect(
            "final_recommendations_agent.recommendations",
            "update_837_agent.final_recommendations",
        )

        # 3) Frontend recommendation (parallel with Update837, uses service_line_data)
        self.pipeline.add_component(
            "rec_to_frontend_agent",
            RecToFrontendAgentNode(),
        )
        self.pipeline.connect(
            "service_line_orchestrator.service_lines_results",
            "rec_to_frontend_agent.service_line_data",
        )

        # ====================================================================
        # STAGE 6: Code Search and Validation
        # ====================================================================
        self.pipeline.add_component(
            "code_search_validation",
            CodeSearchAndValidationPipeline(),
        )

        # Wire service_line_results to code validation
        self.pipeline.connect(
            "service_line_orchestrator.service_lines_results",
            "code_search_validation.service_line_data",
        )

        # ====================================================================
        # STAGE 7: Frontend Transformation
        # ====================================================================
        self.pipeline.add_component(
            "frontend_transform",
            FrontendTransformNode(),
        )

        # Collect all needed inputs for frontend transform
        self.pipeline.connect(
            "claim_formatter.frontend_context",
            "frontend_transform.frontend_context",
        )
        self.pipeline.connect(
            "rec_to_frontend_agent.frontend_recommendation",
            "frontend_transform.frontend_recommendation",
        )
        self.pipeline.connect(
            "code_search_validation.enriched_data",
            "frontend_transform.enriched_service_line_data",
        )
        self.pipeline.connect(
            "update_837_agent.updated_837",
            "frontend_transform.updated_837",
        )
        # ====================================================================
        # STAGE 8: KPI Calculation
        # ====================================================================
        self.pipeline.add_component(
            "kpi_calculator",
            KPICalculatorNode(),
        )

        # Wire frontend output to KPI calculator
        self.pipeline.connect(
            "frontend_transform.frontend_output",
            "kpi_calculator.frontend_output",
        )

        # ====================================================================
        # STAGE 9: Save Processed Claim
        # ====================================================================
        self.pipeline.add_component(
            "save_processed_claim",
            SaveProcessedClaimNode(),
        )

        # Wire KPI-enriched claim to save node
        self.pipeline.connect(
            "kpi_calculator.enriched_claim",
            "save_processed_claim.claim_data",
        )

    async def run_async(
        self,
        claim_id: str,
        organization_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Run the complete claim remediation pipeline (async version).

        Routes inputs to the internal pipeline and returns combined outputs.

        Args:
            claim_id: Claim identifier for retrieval
            organization_id: Organization ID for multi-tenant isolation
            **kwargs: Additional optional parameters

        Returns:
            Dictionary with pipeline results from all stages.

        """
        # Determine which components to include outputs from based on
        # output_mapping. This is necessary because Haystack only returns
        # leaf component outputs by default
        include_outputs_from = {path.split(".")[0] for path in self.output_mapping}

        # Run the pipeline and get raw outputs
        pipeline_outputs = await self.pipeline.run_async(
            data={
                "claim_retriever": {
                    "claim_id": claim_id,
                    "organization_id": organization_id,
                }
            },
            include_outputs_from=include_outputs_from,
        )

        mapped = self._map_explicit_outputs(pipeline_outputs, self.output_mapping)
        # Drop the full outputs dict so the GC can reclaim all intermediate
        # component payloads (clinical evidence, service-line results, etc.)
        # that are still alive only through this reference.
        del pipeline_outputs
        return mapped

    def run(
        self,
        claim_id: str,
        organization_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Run the complete claim remediation pipeline (sync wrapper).

        This is a synchronous wrapper around the async implementation.
        Not recommended for production async code.

        Args:
            claim_id: Claim identifier for retrieval
            organization_id: Organization ID for multi-tenant isolation
            **kwargs: Additional optional parameters

        Returns:
            Dictionary with pipeline results from all stages.

        """
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

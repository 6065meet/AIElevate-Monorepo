"""Enhanced end-to-end claim remediation pipeline.

This module owns only the top-level Haystack graph for the enhanced
single-claim flow. The key policy change in this graph is that coverage
analysis now consumes upstream ``policy_bot_enrichment`` exposed by
``ClaimFormatterNode`` from the master-schema claim document, rather than
re-deriving payer/plan candidates independently downstream.
"""

from typing import Any

from haystack import AsyncPipeline, super_component

from app.components.gateways.claim import ClaimRetrieverNode, SaveProcessedClaimNode
from app.pipelines.process_single_claim.processors.claim_transform import (
    ClaimFormatterNode,
)
from app.pipelines.process_single_claim.processors.code_validation import (
    CodeSearchAndValidationPipeline,
)
from app.pipelines.process_single_claim.processors.frontend_transform import (
    FrontendTransformNode,
)
from app.pipelines.process_single_claim.processors.kpi_calculator import (
    KPICalculatorNode,
)
from app.pipelines.process_single_claim.processors.recommendation_agents import (
    FinalServiceLineRecommendationsAgentNode,
    RecToFrontendAgentNode,
    Update837AgentNode,
)
from app.pipelines.process_single_claim_enhanced.clinical.orchestrator import (  # noqa: E501
    ClinicalEvidenceOrchestratorEnhancedNode,
)
from app.pipelines.process_single_claim_enhanced.coverage.medicare_analysis import (  # noqa: E501
    MedicarePolicyAnalysisNode,
)
from app.pipelines.process_single_claim_enhanced.coverage.medicare_collection import (  # noqa: E501
    MedicareCoverageCollectionNode,
)
from app.pipelines.process_single_claim_enhanced.coverage.node import (  # noqa: E501
    CoverageAnalysisEnhancedNode,
)
from app.pipelines.process_single_claim_enhanced.denial_synthesizer_enhanced import (  # noqa: E501
    DenialSynthesizerEnhancedNode,
)
from app.pipelines.process_single_claim_enhanced.downstream_contract_adapter import (  # noqa: E501
    DownstreamContractAdapterNode,
)
from app.pipelines.process_single_claim_enhanced.icd10 import ICD10AnalysisNode
from app.pipelines.process_single_claim_enhanced.service_lines.orchestrator import (  # noqa: E501
    ServiceLineProcessingOrchestratorEnhancedNode,
)


@super_component
class ProcessSingleClaimEnhancedPipeline:
    """Enhanced claim remediation pipeline preserving existing downstream stages.

    High-level stages:
    1. Retrieve the master-schema claim document.
    2. Format the claim, including upstream policy enrichment.
    3. Synthesize denied lines and clinical context.
    4. Run enhanced coverage analysis from upstream-enriched policy candidates.
    5. Generate service-line recommendations and downstream artifacts.
    6. Build frontend output and persist the processed claim.
    """

    def __init__(self) -> None:
        """Build the enhanced claim remediation pipeline graph."""
        self.pipeline = AsyncPipeline()

        self.output_mapping = {
            "save_processed_claim.save_result": "save_result",
            "frontend_transform.frontend_output": "frontend_output",
        }

        self.pipeline.add_component("claim_retriever", ClaimRetrieverNode())
        self.pipeline.add_component("claim_formatter", ClaimFormatterNode())
        self.pipeline.connect("claim_retriever.claim", "claim_formatter.claim")
        self.pipeline.connect(
            "claim_retriever.organization_id", "claim_formatter.organization_id"
        )

        self.pipeline.add_component(
            "denial_synthesizer", DenialSynthesizerEnhancedNode()
        )
        self.pipeline.connect("claim_retriever.claim_id", "denial_synthesizer.claim_id")
        self.pipeline.connect(
            "claim_formatter.service_lines", "denial_synthesizer.service_lines"
        )

        self.pipeline.add_component(
            "clinical_evidence_orchestrator", ClinicalEvidenceOrchestratorEnhancedNode()
        )
        self.pipeline.connect(
            "claim_formatter.service_date",
            "clinical_evidence_orchestrator.service_date",
        )
        self.pipeline.connect(
            "claim_formatter.hopi", "clinical_evidence_orchestrator.hopi"
        )
        self.pipeline.connect(
            "claim_formatter.phys_ex", "clinical_evidence_orchestrator.phys_ex"
        )
        self.pipeline.connect(
            "claim_formatter.dap", "clinical_evidence_orchestrator.dap"
        )
        self.pipeline.connect(
            "claim_formatter.orders", "clinical_evidence_orchestrator.orders"
        )
        self.pipeline.connect(
            "claim_formatter.clinical_notes",
            "clinical_evidence_orchestrator.clinical_notes",
        )
        self.pipeline.connect(
            "denial_synthesizer.denial", "clinical_evidence_orchestrator.denial"
        )

        self.pipeline.add_component(
            "medicare_coverage_collection", MedicareCoverageCollectionNode()
        )
        self.pipeline.connect(
            "denial_synthesizer.denial", "medicare_coverage_collection.denial"
        )
        self.pipeline.connect(
            "claim_formatter.service_lines",
            "medicare_coverage_collection.service_lines",
        )
        self.pipeline.connect(
            "claim_formatter.coverage_state",
            "medicare_coverage_collection.coverage_state",
        )
        self.pipeline.connect(
            "claim_formatter.service_date",
            "medicare_coverage_collection.service_date",
        )
        self.pipeline.connect(
            "claim_formatter.payer_name",
            "medicare_coverage_collection.payer_name",
        )
        self.pipeline.connect(
            "claim_formatter.payer_alias",
            "medicare_coverage_collection.payer_alias",
        )
        self.pipeline.connect(
            "claim_formatter.payer_claim_type",
            "medicare_coverage_collection.payer_claim_type",
        )
        self.pipeline.connect(
            "claim_formatter.policy_bot_enrichment",
            "medicare_coverage_collection.policy_bot_enrichment",
        )

        self.pipeline.add_component(
            "medicare_policy_analysis", MedicarePolicyAnalysisNode()
        )
        self.pipeline.connect(
            "denial_synthesizer.denial", "medicare_policy_analysis.denial"
        )
        self.pipeline.connect(
            "medicare_coverage_collection.medicare_coverage_by_line",
            "medicare_policy_analysis.medicare_coverage_by_line",
        )

        self.pipeline.add_component("coverage_analysis", CoverageAnalysisEnhancedNode())
        self.pipeline.connect("denial_synthesizer.denial", "coverage_analysis.denial")
        self.pipeline.connect(
            "claim_formatter.service_lines", "coverage_analysis.service_lines"
        )
        self.pipeline.connect(
            "claim_formatter.service_date", "coverage_analysis.service_date"
        )
        self.pipeline.connect(
            "claim_formatter.policy_bot_enrichment",
            "coverage_analysis.policy_bot_enrichment",
        )
        self.pipeline.connect(
            "medicare_policy_analysis.medicare_policy_by_line",
            "coverage_analysis.medicare_policy_by_line",
        )

        self.pipeline.add_component("icd10_analysis", ICD10AnalysisNode())
        self.pipeline.connect(
            "claim_formatter.service_date",
            "icd10_analysis.service_date",
        )
        self.pipeline.connect(
            "claim_formatter.service_lines",
            "icd10_analysis.service_lines",
        )

        self.pipeline.add_component(
            "service_line_orchestrator", ServiceLineProcessingOrchestratorEnhancedNode()
        )
        self.pipeline.connect(
            "denial_synthesizer.denial", "service_line_orchestrator.denial"
        )
        self.pipeline.connect(
            "claim_formatter.service_lines", "service_line_orchestrator.service_lines"
        )
        self.pipeline.connect(
            "clinical_evidence_orchestrator.merged_context",
            "service_line_orchestrator.clinical_context",
        )
        self.pipeline.connect(
            "coverage_analysis.coverage_by_line",
            "service_line_orchestrator.coverage_by_line",
        )
        self.pipeline.connect(
            "coverage_analysis.policy_catalog",
            "service_line_orchestrator.policy_catalog",
        )
        self.pipeline.connect(
            "icd10_analysis.icd10_analysis",
            "service_line_orchestrator.icd10_analysis",
        )
        self.pipeline.connect(
            "claim_formatter.claim_id_nbr",
            "service_line_orchestrator.claim_id_nbr",
        )
        self.pipeline.connect(
            "claim_formatter.service_date",
            "service_line_orchestrator.service_date",
        )
        self.pipeline.connect(
            "claim_formatter.organization_id",
            "service_line_orchestrator.organization_id",
        )
        self.pipeline.connect(
            "claim_formatter.payer_id",
            "service_line_orchestrator.payer_id",
        )

        self.pipeline.add_component(
            "downstream_adapter", DownstreamContractAdapterNode()
        )
        self.pipeline.connect(
            "service_line_orchestrator.service_lines_results",
            "downstream_adapter.service_lines_results",
        )
        self.pipeline.connect(
            "claim_formatter.service_lines", "downstream_adapter.original_service_lines"
        )
        self.pipeline.connect(
            "coverage_analysis.coverage_by_line",
            "downstream_adapter.coverage_by_line",
        )

        self.pipeline.add_component(
            "final_recommendations_agent", FinalServiceLineRecommendationsAgentNode()
        )
        self.pipeline.connect(
            "downstream_adapter.service_line_data",
            "final_recommendations_agent.service_line_data",
        )

        self.pipeline.add_component("update_837_agent", Update837AgentNode())
        self.pipeline.connect(
            "final_recommendations_agent.recommendations",
            "update_837_agent.final_recommendations",
        )

        self.pipeline.add_component("rec_to_frontend_agent", RecToFrontendAgentNode())
        self.pipeline.connect(
            "downstream_adapter.service_line_data",
            "rec_to_frontend_agent.service_line_data",
        )

        self.pipeline.add_component(
            "code_search_validation", CodeSearchAndValidationPipeline()
        )
        self.pipeline.connect(
            "downstream_adapter.service_line_data",
            "code_search_validation.service_line_data",
        )

        self.pipeline.add_component("frontend_transform", FrontendTransformNode())
        self.pipeline.connect(
            "claim_formatter.frontend_context", "frontend_transform.frontend_context"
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
            "update_837_agent.updated_837", "frontend_transform.updated_837"
        )
        self.pipeline.connect(
            "service_line_orchestrator.claim_enrichment",
            "frontend_transform.truepay_enrichment",
        )

        self.pipeline.add_component("kpi_calculator", KPICalculatorNode())
        self.pipeline.connect(
            "frontend_transform.frontend_output", "kpi_calculator.frontend_output"
        )

        self.pipeline.add_component("save_processed_claim", SaveProcessedClaimNode())
        self.pipeline.connect(
            "kpi_calculator.enriched_claim", "save_processed_claim.claim_data"
        )

    async def run_async(
        self,
        claim_id: str,
        organization_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Run the enhanced end-to-end pipeline for one claim."""
        include_outputs_from = {path.split(".")[0] for path in self.output_mapping}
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
        del pipeline_outputs
        return mapped

    def run(
        self,
        claim_id: str,
        organization_id: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """Run sync variant (unsupported)."""
        raise NotImplementedError(
            f"{self.__class__.__name__} only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

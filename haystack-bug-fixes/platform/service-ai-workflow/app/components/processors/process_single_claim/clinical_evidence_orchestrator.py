"""Orchestrator component that runs all clinical evidence analyzers in parallel."""

from typing import Any

from haystack import AsyncPipeline, super_component

from app.components.processors.process_single_claim.clinical_evidence_analyzers import (
    DapAgentNode,
    HopiAgentNode,
    OrdersAgentNode,
    PhysicalExamAgentNode,
)
from app.models.clinical_evidence import (
    ClinicalEvidenceBundle,
    MergedClinicalContext,
    ServiceLineEvidence,
)
from app.models.denial import Denial
from app.observability import described_component as component


@super_component
class ClinicalEvidenceOrchestratorNode:
    """Orchestrator that runs all 4 clinical evidence analyzers in parallel.

    This super component creates an internal AsyncPipeline that coordinates execution
    of HOPI, Physical Exam, DAP, and Orders agents concurrently. The pipeline
    automatically schedules independent agents to run in parallel, then merges
    their outputs into a unified MergedClinicalContext.

    Inputs:
        service_date: str - Date of service
        hopi: str - History of present illness context
        phys_ex: str - Physical exam context
        dap: str - Diagnosis/assessment/plan context
        orders: str - Orders context
        denial: Denial | dict[str, Any] - Denial with denied service lines

    Outputs:
        merged_context: MergedClinicalContext - Aggregated clinical evidence
    """

    def __init__(self) -> None:
        """Initialize the clinical evidence orchestrator."""
        # Create and configure the internal pipeline
        self.pipeline = AsyncPipeline()

        # Add the 4 clinical evidence analyzer agents
        self.pipeline.add_component("hopi_agent", HopiAgentNode())
        self.pipeline.add_component("pe_agent", PhysicalExamAgentNode())
        self.pipeline.add_component("dap_agent", DapAgentNode())
        self.pipeline.add_component("orders_agent", OrdersAgentNode())

        # Add the merger component that aggregates evidence
        self.pipeline.add_component(
            "evidence_merger",
            _MergeEvidenceComponent(),
        )

        # Connect all 4 agents' outputs to the merger
        # NOTE: Agents output "clinical_evidence", not "analysis"
        self.pipeline.connect("hopi_agent.clinical_evidence", "evidence_merger.hopi")
        self.pipeline.connect(
            "pe_agent.clinical_evidence", "evidence_merger.physical_exam"
        )
        self.pipeline.connect("dap_agent.clinical_evidence", "evidence_merger.dap")
        self.pipeline.connect(
            "orders_agent.clinical_evidence", "evidence_merger.orders"
        )


@component
class _MergeEvidenceComponent:
    """Internal component that merges ClinicalEvidenceBundle objects.

    This component is used internally by the orchestrator to combine evidence
    from all 4 clinical sources into a single MergedClinicalContext.
    """

    def __init__(self) -> None:
        """Initialize the merge component."""
        pass

    @component.output_types(merged_context=MergedClinicalContext)
    def run(
        self,
        hopi: Any,
        physical_exam: Any,
        dap: Any,
        orders: Any,
        denial: Denial | dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Merge evidence bundles from all 4 clinical sources.

        Args:
            hopi: ClinicalEvidenceBundle from HOPI analysis.
            physical_exam: ClinicalEvidenceBundle from Physical Exam analysis.
            dap: ClinicalEvidenceBundle from DAP analysis.
            orders: ClinicalEvidenceBundle from Orders analysis.
            denial: Optional denial object to extract claim_id. Defaults to None.

        Returns:
            Dictionary containing MergedClinicalContext under "merged_context" key.

        """
        return self._merge_evidence(
            denial=denial,
            hopi=hopi,
            physical_exam=physical_exam,
            dap=dap,
            orders=orders,
        )

    @component.output_types(merged_context=MergedClinicalContext)
    async def run_async(
        self,
        hopi: Any,
        physical_exam: Any,
        dap: Any,
        orders: Any,
        denial: Denial | dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Async variant to merge evidence bundles from all 4 clinical sources.

        Args:
            hopi: ClinicalEvidenceBundle from HOPI analysis.
            physical_exam: ClinicalEvidenceBundle from Physical Exam analysis.
            dap: ClinicalEvidenceBundle from DAP analysis.
            orders: ClinicalEvidenceBundle from Orders analysis.
            denial: Optional denial object to extract claim_id. Defaults to None.

        Returns:
            Dictionary containing MergedClinicalContext under "merged_context" key.

        """
        return self._merge_evidence(
            denial=denial,
            hopi=hopi,
            physical_exam=physical_exam,
            dap=dap,
            orders=orders,
        )

    @staticmethod
    def _merge_evidence(
        denial: Denial | dict[str, Any] | None,
        hopi: Any,
        physical_exam: Any,
        dap: Any,
        orders: Any,
    ) -> dict[str, Any]:
        """Merge per-source ClinicalEvidenceBundle objects.

        Args:
            denial: The denial object containing claim_id, or None.
            hopi: ClinicalEvidenceBundle from HOPI analysis.
            physical_exam: ClinicalEvidenceBundle from Physical Exam analysis.
            dap: ClinicalEvidenceBundle from DAP analysis.
            orders: ClinicalEvidenceBundle from Orders analysis.

        Returns:
            Dictionary containing MergedClinicalContext under "merged_context" key.

        """
        bundles: list[ClinicalEvidenceBundle] = [hopi, physical_exam, dap, orders]

        all_evidence: list[ServiceLineEvidence] = []
        summaries: list[str] = []

        for b in bundles:
            all_evidence.extend(b.service_line_evidence)
            if b.narrative_summary:
                summaries.append(f"[{b.source}] {b.narrative_summary}")

        overall_summary = "\n\n".join(summaries) if summaries else None

        merged_context = MergedClinicalContext(
            claim_id=denial.claim_id,
            overall_clinical_summary=overall_summary,
            service_line_evidence=all_evidence,
        )

        return {"merged_context": merged_context}

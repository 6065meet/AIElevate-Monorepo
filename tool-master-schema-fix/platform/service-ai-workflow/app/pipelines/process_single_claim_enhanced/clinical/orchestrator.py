"""Enhanced clinical evidence orchestrator.

This module wires the enhanced clinical analyzers into a focused
supercomponent. It owns orchestration only: analyzer instantiation, fan-out,
and merge wiring. The analyzer behavior and merge logic live in sibling modules.
"""

from haystack import AsyncPipeline, super_component

from .analyzers import (
    ClinicalNotesEnhancedAgentNode,
    DapEnhancedAgentNode,
    HopiEnhancedAgentNode,
    OrdersEnhancedAgentNode,
    PhysicalExamEnhancedAgentNode,
)
from .merge import MergeEnhancedEvidenceComponent


@super_component
class ClinicalEvidenceOrchestratorEnhancedNode:
    """Runs enhanced clinical analyzers in parallel and merges outputs."""

    def __init__(self) -> None:
        """Initialize the enhanced clinical orchestration graph."""
        self.pipeline = AsyncPipeline()
        self.pipeline.add_component("hopi_agent", HopiEnhancedAgentNode())
        self.pipeline.add_component("pe_agent", PhysicalExamEnhancedAgentNode())
        self.pipeline.add_component("dap_agent", DapEnhancedAgentNode())
        self.pipeline.add_component("orders_agent", OrdersEnhancedAgentNode())
        self.pipeline.add_component("cn_agent", ClinicalNotesEnhancedAgentNode())
        self.pipeline.add_component("evidence_merger", MergeEnhancedEvidenceComponent())

        self.pipeline.connect("hopi_agent.clinical_evidence", "evidence_merger.hopi")
        self.pipeline.connect(
            "pe_agent.clinical_evidence", "evidence_merger.physical_exam"
        )
        self.pipeline.connect("dap_agent.clinical_evidence", "evidence_merger.dap")
        self.pipeline.connect(
            "orders_agent.clinical_evidence", "evidence_merger.orders"
        )
        self.pipeline.connect(
            "cn_agent.clinical_evidence", "evidence_merger.clinical_notes"
        )

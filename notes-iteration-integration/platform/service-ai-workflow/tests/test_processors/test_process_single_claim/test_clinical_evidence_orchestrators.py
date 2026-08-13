"""Tests for the clinical evidence orchestrator super component."""

from types import SimpleNamespace

import pytest

import app.components.processors.process_single_claim.clinical_evidence_orchestrator as mod  # noqa: E501
from app.models.clinical_evidence import (
    ClinicalEvidenceBundle,
    NoteLocation,
    ServiceLineEvidence,
)


class _FakeAsyncPipeline:
    """Fake AsyncPipeline that records components and connections."""

    def __init__(self) -> None:
        """Initialize the fake pipeline."""
        self.added = []
        self.connections = []

    def add_component(self, name, component):
        """Record a component addition."""
        self.added.append((name, component))

    def connect(self, source, target):
        """Record a pipeline connection."""
        self.connections.append((source, target))

    def inputs(self, *args, **kwargs):
        """Return empty pipeline inputs for SuperComponent initialization."""
        return {}

    def outputs(self, *args, **kwargs):
        """Return empty pipeline outputs for SuperComponent initialization."""
        return {}


def _bundle(
    source: str, summary: str | None, svc_line_id: str
) -> ClinicalEvidenceBundle:
    """Create a ClinicalEvidenceBundle with one evidence entry."""
    return ClinicalEvidenceBundle(
        claim_id="C1",
        source=source,
        narrative_summary=summary,
        service_line_evidence=[
            ServiceLineEvidence(
                svc_line_id=svc_line_id,
                cpt="99214",
                dx_codes=["I10"],
                policy_criterion="Medical necessity",
                clinical_snippet="Snippet",
                note_location=NoteLocation(source=source, date="2024-10-08"),
                supports_service=True,
                supports_appeal=True,
                confidence=0.8,
            )
        ],
    )


@pytest.fixture
def denial_obj():
    """Return a minimal denial-like object with claim_id."""
    return SimpleNamespace(claim_id="C_DENIAL")


def test_clinical_evidence_orchestrator_wires_pipeline(monkeypatch):
    """Wire the four agents and merger into the internal pipeline."""
    fake_pipeline = _FakeAsyncPipeline()
    monkeypatch.setattr(mod, "AsyncPipeline", lambda: fake_pipeline)

    monkeypatch.setattr(mod, "HopiAgentNode", lambda: SimpleNamespace())
    monkeypatch.setattr(mod, "PhysicalExamAgentNode", lambda: SimpleNamespace())
    monkeypatch.setattr(mod, "DapAgentNode", lambda: SimpleNamespace())
    monkeypatch.setattr(mod, "OrdersAgentNode", lambda: SimpleNamespace())

    _orch = mod.ClinicalEvidenceOrchestratorNode()

    added_names = [name for name, _ in fake_pipeline.added]
    assert added_names == [
        "hopi_agent",
        "pe_agent",
        "dap_agent",
        "orders_agent",
        "evidence_merger",
    ]

    assert (
        "hopi_agent.clinical_evidence",
        "evidence_merger.hopi",
    ) in fake_pipeline.connections
    assert (
        "pe_agent.clinical_evidence",
        "evidence_merger.physical_exam",
    ) in fake_pipeline.connections
    assert (
        "dap_agent.clinical_evidence",
        "evidence_merger.dap",
    ) in fake_pipeline.connections
    assert (
        "orders_agent.clinical_evidence",
        "evidence_merger.orders",
    ) in fake_pipeline.connections


def test_merge_component_run_delegates_to_merge_evidence(denial_obj, monkeypatch):
    """Delegate run() to _merge_evidence()."""
    comp = mod._MergeEvidenceComponent()

    called = {}

    def _fake_merge(*, denial, hopi, physical_exam, dap, orders):
        """Capture args and return a sentinel."""
        called["args"] = (denial, hopi, physical_exam, dap, orders)
        return {"merged_context": "SENTINEL"}

    monkeypatch.setattr(comp, "_merge_evidence", _fake_merge)

    out = comp.run(
        hopi="H",
        physical_exam="P",
        dap="D",
        orders="O",
        denial=denial_obj,
    )
    assert out == {"merged_context": "SENTINEL"}
    assert called["args"] == (denial_obj, "H", "P", "D", "O")


@pytest.mark.asyncio
async def test_merge_component_run_async_delegates_to_merge_evidence(
    denial_obj, monkeypatch
):
    """Delegate run_async() to _merge_evidence()."""
    comp = mod._MergeEvidenceComponent()

    called = {}

    def _fake_merge(*, denial, hopi, physical_exam, dap, orders):
        """Capture args and return a sentinel."""
        called["args"] = (denial, hopi, physical_exam, dap, orders)
        return {"merged_context": "SENTINEL"}

    monkeypatch.setattr(comp, "_merge_evidence", _fake_merge)

    out = await comp.run_async(
        hopi="H",
        physical_exam="P",
        dap="D",
        orders="O",
        denial=denial_obj,
    )
    assert out == {"merged_context": "SENTINEL"}
    assert called["args"] == (denial_obj, "H", "P", "D", "O")


def test_merge_evidence_merges_evidence_and_summaries(denial_obj):
    """Merge service line evidence and build an overall summary."""
    hopi = _bundle("hopi", "HOPI summary", "01")
    pe = _bundle("physical_exam", "PE summary", "02")
    dap = _bundle("dap", None, "03")
    orders = _bundle("orders", "Orders summary", "04")

    out = mod._MergeEvidenceComponent._merge_evidence(
        denial=denial_obj,
        hopi=hopi,
        physical_exam=pe,
        dap=dap,
        orders=orders,
    )

    merged = out["merged_context"]
    assert merged.claim_id == "C_DENIAL"

    assert merged.overall_clinical_summary is not None
    assert "[hopi] HOPI summary" in merged.overall_clinical_summary
    assert "[physical_exam] PE summary" in merged.overall_clinical_summary
    assert "[orders] Orders summary" in merged.overall_clinical_summary
    assert "[dap]" not in merged.overall_clinical_summary

    assert len(merged.service_line_evidence) == 4
    assert {e.svc_line_id for e in merged.service_line_evidence} == {
        "01",
        "02",
        "03",
        "04",
    }


def test_merge_evidence_handles_no_summaries(denial_obj):
    """Set overall summary to None when no source has a summary."""
    hopi = _bundle("hopi", None, "01")
    pe = _bundle("physical_exam", None, "02")
    dap = _bundle("dap", None, "03")
    orders = _bundle("orders", None, "04")

    out = mod._MergeEvidenceComponent._merge_evidence(
        denial=denial_obj,
        hopi=hopi,
        physical_exam=pe,
        dap=dap,
        orders=orders,
    )

    merged = out["merged_context"]
    assert merged.overall_clinical_summary is None
    assert len(merged.service_line_evidence) == 4

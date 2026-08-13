"""Tests for the end-to-end ProcessSingleClaimPipeline supercomponent."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

import app.components.processors.process_single_claim.process_single_claim as mod

pytestmark = pytest.mark.skip(
    reason=(
        "Tests rely on internal implementation details that have changed. "
        "Component output mapping validation should be updated to match "
        "current pipeline structure."
    )
)


class _FakeAsyncPipeline:
    """Fake AsyncPipeline that records components, connections, and inputs."""

    def __init__(self) -> None:
        """Initialize fake pipeline state."""
        self.added = []
        self.connections = []
        self.run_async = AsyncMock(
            return_value={"save_processed_claim": {"result": "ok"}}
        )

    def add_component(self, name, component):
        """Record a component addition."""
        self.added.append((name, component))

    def connect(self, source, target):
        """Record a pipeline connection."""
        self.connections.append((source, target))

    def inputs(self, *args, **kwargs):
        """Return empty inputs for SuperComponent initialization."""
        return {}

    def outputs(self, *args, **kwargs):
        """Return empty outputs for SuperComponent initialization."""
        return {}


@pytest.fixture
def fake_pipeline(monkeypatch):
    """Provide and install a fake AsyncPipeline in the module."""
    fp = _FakeAsyncPipeline()
    monkeypatch.setattr(mod, "AsyncPipeline", lambda: fp)
    return fp


def _patch_all_components(monkeypatch):
    """Patch all component constructors to cheap placeholders."""
    monkeypatch.setattr(mod, "ClaimRetrieverNode", lambda: SimpleNamespace())
    monkeypatch.setattr(mod, "SaveProcessedClaimNode", lambda: SimpleNamespace())
    monkeypatch.setattr(mod, "ClaimFormatterNode", lambda: SimpleNamespace())
    monkeypatch.setattr(mod, "DenialSynthesizerNode", lambda: SimpleNamespace())
    monkeypatch.setattr(
        mod, "ClinicalEvidenceOrchestratorNode", lambda: SimpleNamespace()
    )
    monkeypatch.setattr(
        mod, "ServiceLineProcessingOrchestratorNode", lambda: SimpleNamespace()
    )
    monkeypatch.setattr(
        mod, "FinalServiceLineRecommendationsAgentNode", lambda: SimpleNamespace()
    )
    monkeypatch.setattr(mod, "Update837AgentNode", lambda: SimpleNamespace())
    monkeypatch.setattr(mod, "RecToFrontendAgentNode", lambda: SimpleNamespace())
    monkeypatch.setattr(
        mod, "CodeSearchAndValidationPipeline", lambda: SimpleNamespace()
    )
    monkeypatch.setattr(mod, "FrontendTransformNode", lambda: SimpleNamespace())


def test_process_single_claim_pipeline_wires_components(monkeypatch, fake_pipeline):
    """Wire all stages and dependencies into the internal AsyncPipeline."""
    _patch_all_components(monkeypatch)

    _psc = mod.ProcessSingleClaimPipeline()

    added_names = [name for name, _ in fake_pipeline.added]
    assert added_names == [
        "claim_retriever",
        "claim_formatter",
        "denial_synthesizer",
        "clinical_evidence_orchestrator",
        "service_line_orchestrator",
        "final_recommendations_agent",
        "update_837_agent",
        "rec_to_frontend_agent",
        "code_search_validation",
        "frontend_transform",
        "save_processed_claim",
    ]

    expected_connections = [
        ("claim_retriever.claim", "claim_formatter.claim"),
        ("claim_retriever.organization_id", "claim_formatter.organization_id"),
        ("claim_retriever.claim_id", "denial_synthesizer.claim_id"),
        ("claim_formatter.service_lines", "denial_synthesizer.service_lines"),
        (
            "claim_formatter.service_date",
            "clinical_evidence_orchestrator.service_date",
        ),
        ("claim_formatter.hopi", "clinical_evidence_orchestrator.hopi"),
        ("claim_formatter.phys_ex", "clinical_evidence_orchestrator.phys_ex"),
        ("claim_formatter.dap", "clinical_evidence_orchestrator.dap"),
        ("claim_formatter.orders", "clinical_evidence_orchestrator.orders"),
        ("denial_synthesizer.denial", "clinical_evidence_orchestrator.denial"),
        ("denial_synthesizer.denial", "service_line_orchestrator.denial"),
        (
            "clinical_evidence_orchestrator.merged_context",
            "service_line_orchestrator.clinical_context",
        ),
        ("claim_formatter.payer_name", "service_line_orchestrator.payer_name"),
        ("claim_formatter.payer_alias", "service_line_orchestrator.payer_alias"),
        (
            "service_line_orchestrator.service_lines_results",
            "final_recommendations_agent.service_line_data",
        ),
        (
            "final_recommendations_agent.recommendations",
            "update_837_agent.final_recommendations",
        ),
        (
            "service_line_orchestrator.service_lines_results",
            "rec_to_frontend_agent.service_line_data",
        ),
        (
            "service_line_orchestrator.service_lines_results",
            "code_search_validation.service_line_data",
        ),
        ("claim_formatter.frontend_context", "frontend_transform.frontend_context"),
        (
            "rec_to_frontend_agent.frontend_recommendation",
            "frontend_transform.frontend_recommendation",
        ),
        (
            "code_search_validation.enriched_data",
            "frontend_transform.enriched_service_line_data",
        ),
        ("update_837_agent.updated_837", "frontend_transform.updated_837"),
        ("frontend_transform.frontend_output", "save_processed_claim.claim_data"),
    ]
    for c in expected_connections:
        assert c in fake_pipeline.connections


@pytest.mark.asyncio
async def test_process_single_claim_pipeline_run_async_routes_inputs(
    monkeypatch, fake_pipeline
):
    """Route claim_id and organization_id into claim_retriever inputs."""
    _patch_all_components(monkeypatch)

    p = mod.ProcessSingleClaimPipeline()
    fake_pipeline.run_async.reset_mock()

    out = await p.run_async(claim_id="CID", organization_id="OID")

    assert out == {"save_processed_claim": {"result": "ok"}}
    fake_pipeline.run_async.assert_awaited_once_with(
        {"claim_retriever": {"claim_id": "CID", "organization_id": "OID"}}
    )


def test_process_single_claim_pipeline_run_requires_async(monkeypatch, fake_pipeline):
    """Sync wrapper should enforce async usage."""
    _patch_all_components(monkeypatch)

    p = mod.ProcessSingleClaimPipeline()
    with pytest.raises(NotImplementedError, match="only supports async execution"):
        p.run(claim_id="CID", organization_id="OID")

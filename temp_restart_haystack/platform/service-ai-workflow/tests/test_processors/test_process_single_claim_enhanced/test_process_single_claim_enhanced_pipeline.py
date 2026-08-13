"""Integration-style tests for the enhanced process-single-claim pipeline."""

from types import SimpleNamespace

import pytest

import app.pipelines.process_single_claim_enhanced.pipeline as enhanced_pipeline_module  # noqa: E501


@pytest.mark.asyncio
async def test_enhanced_pipeline_maps_explicit_outputs_and_include_outputs(monkeypatch):
    """Run should request only mapped outputs and return mapped output keys."""

    class _FakeAsyncPipeline:
        def __init__(self):
            self.components = {}
            self.connections = []
            self.last_run_data = None
            self.last_include_outputs_from = None

        def add_component(self, name, component):
            self.components[name] = component

        def connect(self, source, target):
            self.connections.append((source, target))

        def inputs(self):
            return {
                "claim_retriever": {
                    "claim_id": {"type": str, "is_mandatory": True},
                    "organization_id": {"type": str, "is_mandatory": True},
                }
            }

        def outputs(self, include_components_with_connected_outputs=False):
            return {
                "save_processed_claim": {
                    "save_result": {"type": dict, "is_mandatory": False}
                },
                "frontend_transform": {
                    "frontend_output": {"type": dict, "is_mandatory": False}
                },
            }

        async def run_async(self, data, include_outputs_from):
            self.last_run_data = data
            self.last_include_outputs_from = include_outputs_from
            return {
                "save_processed_claim": {"save_result": {"result": "created"}},
                "frontend_transform": {"frontend_output": {"services": []}},
            }

    fake_pipeline = _FakeAsyncPipeline()

    monkeypatch.setattr(
        enhanced_pipeline_module,
        "AsyncPipeline",
        lambda: fake_pipeline,
    )
    monkeypatch.setattr(
        enhanced_pipeline_module, "ClaimRetrieverNode", lambda: SimpleNamespace()
    )
    monkeypatch.setattr(
        enhanced_pipeline_module, "ClaimFormatterNode", lambda: SimpleNamespace()
    )
    monkeypatch.setattr(
        enhanced_pipeline_module,
        "DenialSynthesizerEnhancedNode",
        lambda: SimpleNamespace(),
    )
    monkeypatch.setattr(
        enhanced_pipeline_module,
        "ClinicalEvidenceOrchestratorEnhancedNode",
        lambda: SimpleNamespace(),
    )
    monkeypatch.setattr(
        enhanced_pipeline_module,
        "CoverageAnalysisEnhancedNode",
        lambda: SimpleNamespace(),
    )
    monkeypatch.setattr(
        enhanced_pipeline_module,
        "ServiceLineProcessingOrchestratorEnhancedNode",
        lambda: SimpleNamespace(),
    )
    monkeypatch.setattr(
        enhanced_pipeline_module,
        "DownstreamContractAdapterNode",
        lambda: SimpleNamespace(),
    )
    monkeypatch.setattr(
        enhanced_pipeline_module,
        "FinalServiceLineRecommendationsAgentNode",
        lambda: SimpleNamespace(),
    )
    monkeypatch.setattr(
        enhanced_pipeline_module, "Update837AgentNode", lambda: SimpleNamespace()
    )
    monkeypatch.setattr(
        enhanced_pipeline_module, "RecToFrontendAgentNode", lambda: SimpleNamespace()
    )
    monkeypatch.setattr(
        enhanced_pipeline_module,
        "CodeSearchAndValidationPipeline",
        lambda: SimpleNamespace(),
    )
    monkeypatch.setattr(
        enhanced_pipeline_module, "FrontendTransformNode", lambda: SimpleNamespace()
    )
    monkeypatch.setattr(
        enhanced_pipeline_module, "KPICalculatorNode", lambda: SimpleNamespace()
    )
    monkeypatch.setattr(
        enhanced_pipeline_module, "SaveProcessedClaimNode", lambda: SimpleNamespace()
    )

    pipeline = enhanced_pipeline_module.ProcessSingleClaimEnhancedPipeline()
    out = await pipeline.run_async(claim_id="claim_1", organization_id="org_1")

    assert out == {
        "save_result": {"result": "created"},
        "frontend_output": {"services": []},
    }
    assert fake_pipeline.last_run_data == {
        "claim_retriever": {
            "claim_id": "claim_1",
            "organization_id": "org_1",
        }
    }
    assert fake_pipeline.last_include_outputs_from == {
        "save_processed_claim",
        "frontend_transform",
    }
    assert (
        "service_line_orchestrator.service_lines_results",
        "downstream_adapter.service_lines_results",
    ) in fake_pipeline.connections
    assert (
        "coverage_analysis.coverage_by_line",
        "downstream_adapter.coverage_by_line",
    ) in fake_pipeline.connections
    assert (
        "claim_formatter.policy_bot_enrichment",
        "coverage_analysis.policy_bot_enrichment",
    ) in fake_pipeline.connections
    assert (
        "clinical_evidence_orchestrator.merged_context",
        "service_line_orchestrator.clinical_context",
    ) in fake_pipeline.connections

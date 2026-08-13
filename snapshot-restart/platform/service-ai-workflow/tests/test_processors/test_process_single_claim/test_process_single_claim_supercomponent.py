"""Focused coverage tests for ProcessSingleClaimPipeline wrappers and routing."""

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

import app.components.processors.process_single_claim.process_single_claim as mod


class _FakeAsyncPipeline:
    """Minimal fake AsyncPipeline used for unit tests."""

    def __init__(self) -> None:
        self.added = []
        self.connections = []
        self.run_async = AsyncMock(
            return_value={
                "save_processed_claim": {"save_result": {"doc_id": "doc-1"}},
                "frontend_transform": {"frontend_output": {"status": "ok"}},
            }
        )

    def add_component(self, name, component):
        self.added.append((name, component))

    def connect(self, source, target):
        self.connections.append((source, target))

    def inputs(self, *args, **kwargs):
        return {
            "claim_retriever": {
                "claim_id": {"type": str, "is_mandatory": True},
                "organization_id": {"type": str, "is_mandatory": True},
            },
        }

    def outputs(self, *args, **kwargs):
        # SuperComponent validates output_mapping against pipeline outputs.
        return {
            "save_processed_claim": {"save_result": {"type": dict}},
            "frontend_transform": {"frontend_output": {"type": dict}},
        }


def _patch_components(monkeypatch):
    """Patch all component constructors with lightweight placeholders."""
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


@pytest.fixture
def fake_pipeline(monkeypatch):
    """Install a fake pipeline for deterministic tests."""
    pipeline = _FakeAsyncPipeline()
    monkeypatch.setattr(mod, "AsyncPipeline", lambda: pipeline)
    return pipeline


def test_run_async_routes_inputs_and_maps_output(monkeypatch, fake_pipeline):
    """run_async should forward inputs and include explicit output components."""
    _patch_components(monkeypatch)
    pipeline = mod.ProcessSingleClaimPipeline()
    pipeline._map_explicit_outputs = MagicMock(
        return_value={"save_result": {"doc_id": "doc-1"}}
    )

    result = asyncio.run(pipeline.run_async(claim_id="CLM-1", organization_id="ORG-1"))

    assert result == {"save_result": {"doc_id": "doc-1"}}
    fake_pipeline.run_async.assert_awaited_once()
    kwargs = fake_pipeline.run_async.call_args.kwargs
    assert kwargs["data"] == {
        "claim_retriever": {"claim_id": "CLM-1", "organization_id": "ORG-1"}
    }
    assert kwargs["include_outputs_from"] == {
        "save_processed_claim",
        "frontend_transform",
    }


def test_run_sync_wrapper_requires_async(monkeypatch, fake_pipeline):
    """run() should fail fast and instruct callers to use async."""
    _patch_components(monkeypatch)
    pipeline = mod.ProcessSingleClaimPipeline()

    with pytest.raises(NotImplementedError, match="only supports async execution"):
        pipeline.run(claim_id="CLM-1", organization_id="ORG-1")

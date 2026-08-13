"""Tests for enhanced service-line orchestrator behavior."""

import pytest

import app.pipelines.process_single_claim_enhanced.service_lines.orchestrator as orchestrator_module  # noqa: E501


@pytest.mark.asyncio
async def test_orchestrator_raises_when_any_line_fails(monkeypatch):
    """A single line failure should fail the whole orchestrator run."""
    node = orchestrator_module.ServiceLineProcessingOrchestratorEnhancedNode()

    class _FakeAgent:
        async def run_async(self, denied_service_line, **kwargs):
            if denied_service_line.get("reference_id") == "R2":
                raise RuntimeError("boom")
            return {
                "service_line_recommendation": {
                    "reference_id": "R1",
                    "action_path": "appeal_admin",
                    "denial_root_cause": "medical_necessity",
                    "reasoning": "ok",
                    "policy_evidence": [],
                    "clinical_support_points": [],
                    "recommended_icd10_codes": [],
                    "icd10_rationale": None,
                    "recommended_procedure_code": None,
                    "appeal_arguments": [],
                    "appeal_strength": None,
                    "documentation_needed": [],
                    "summary": "ok",
                    "confidence_score": 0.8,
                }
            }

    monkeypatch.setattr(node, "_agent", _FakeAgent())

    with pytest.raises(RuntimeError, match="boom"):
        await node.run_async(
            denial={
                "denied_service_lines": [
                    {"reference_id": "R1", "denial_root_cause": "medical_necessity"},
                    {"reference_id": "R2", "denial_root_cause": "coding"},
                ]
            },
            service_lines=[],
            clinical_context={},
            coverage_by_line={},
            policy_catalog={},
        )


@pytest.mark.asyncio
async def test_orchestrator_returns_empty_when_no_denied_lines():
    """No denied lines should short-circuit to empty output."""
    node = orchestrator_module.ServiceLineProcessingOrchestratorEnhancedNode()
    out = await node.run_async(
        denial={"denied_service_lines": []},
        service_lines=[],
        clinical_context={},
        coverage_by_line={},
        policy_catalog={},
    )
    assert out == {"service_lines_results": []}


@pytest.mark.asyncio
async def test_orchestrator_collects_results_for_each_line(monkeypatch):
    """Happy path should return model-dumped recommendations for all denied lines."""
    node = orchestrator_module.ServiceLineProcessingOrchestratorEnhancedNode()

    class _FakeRec:
        def __init__(self, reference_id):
            self.reference_id = reference_id

        def model_dump(self):
            return {"reference_id": self.reference_id, "summary": "ok"}

    class _FakeAgent:
        async def run_async(self, denied_service_line, **kwargs):
            return {
                "service_line_recommendation": _FakeRec(
                    denied_service_line.get("reference_id")
                )
            }

    monkeypatch.setattr(node, "_agent", _FakeAgent())
    out = await node.run_async(
        denial={
            "denied_service_lines": [
                {"reference_id": "R1"},
                {"reference_id": "R2"},
            ]
        },
        service_lines=[
            {"submission": {"referenceId": "R1"}},
            {"submission": {"referenceId": "R2"}},
        ],
        clinical_context={},
        coverage_by_line={"R1": {}, "R2": {}},
        policy_catalog={},
    )
    assert out["service_lines_results"] == [
        {"reference_id": "R1", "summary": "ok"},
        {"reference_id": "R2", "summary": "ok"},
    ]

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
            icd10_analysis={},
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
        icd10_analysis={},
    )
    assert out["service_lines_results"] == []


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
        icd10_analysis={"summary": "ok"},
    )
    assert out["service_lines_results"] == [
        {"reference_id": "R1", "summary": "ok"},
        {"reference_id": "R2", "summary": "ok"},
    ]


@pytest.mark.asyncio
async def test_orchestrator_passes_icd10_analysis_to_agent(monkeypatch):
    """The shared ICD-10 analysis payload should be forwarded to each line run."""
    node = orchestrator_module.ServiceLineProcessingOrchestratorEnhancedNode()
    captured = []

    class _FakeAgent:
        async def run_async(self, denied_service_line, **kwargs):
            captured.append(kwargs["icd10_analysis"])
            return {
                "service_line_recommendation": {
                    "reference_id": denied_service_line.get("reference_id"),
                    "summary": "ok",
                }
            }

    monkeypatch.setattr(node, "_agent", _FakeAgent())
    payload = {"summary": "Deterministic ICD-10 analysis"}
    await node.run_async(
        denial={"denied_service_lines": [{"reference_id": "R1"}]},
        service_lines=[{"submission": {"referenceId": "R1"}}],
        clinical_context={},
        coverage_by_line={"R1": {}},
        policy_catalog={},
        icd10_analysis=payload,
    )
    assert captured == [payload]


@pytest.mark.asyncio
async def test_orchestrator_passes_line_truepay_enrichment(monkeypatch):
    """Claim-level enrichment should be built once and forwarded per line."""
    node = orchestrator_module.ServiceLineProcessingOrchestratorEnhancedNode()
    captured = []
    build_claim_calls = {"count": 0}

    async def _fake_build_truepay_claim_enrichment(**kwargs):
        build_claim_calls["count"] += 1
        return {"claim": "enrichment"}

    def _fake_build_truepay_line_enrichment(**kwargs):
        return {"contract": {"id": "contract-1"}, "standard_charges": []}

    class _FakeAgent:
        async def run_async(self, denied_service_line, **kwargs):
            captured.append(kwargs.get("truepay_enrichment"))
            return {
                "service_line_recommendation": {
                    "reference_id": denied_service_line.get("reference_id"),
                    "summary": "ok",
                }
            }

    monkeypatch.setattr(
        orchestrator_module,
        "build_truepay_claim_enrichment",
        _fake_build_truepay_claim_enrichment,
    )
    monkeypatch.setattr(
        orchestrator_module,
        "build_truepay_line_enrichment",
        _fake_build_truepay_line_enrichment,
    )
    monkeypatch.setattr(node, "_agent", _FakeAgent())

    out = await node.run_async(
        denial={"denied_service_lines": [{"reference_id": "R1"}]},
        service_lines=[{"submission": {"referenceId": "R1", "procedureCode": "99213"}}],
        clinical_context={},
        coverage_by_line={"R1": {}},
        policy_catalog={},
        icd10_analysis={},
        claim_id_nbr="claim-1",
        service_date="2026-01-01",
        organization_id="org-1",
        payer_id="payer-ext-1",
    )

    assert build_claim_calls["count"] == 1
    assert out["claim_enrichment"] == {
        "contract": None,
        "payer": None,
        "general_provisions_analysis": None,
    }
    # Per-line truepay_enrichment is forwarded to the agent.
    assert captured == [{"contract": {"id": "contract-1"}, "standard_charges": []}]


def test_serialize_claim_enrichment_omits_contract_without_matching_charge():
    """Only claims with a matching charge should send a contract to the frontend."""
    enrichment = orchestrator_module.TruePayClaimEnrichment(
        payer={"truepay_payer_id": "payer-1"},
        contract={"id": "contract-1", "contract_name": "Contract A"},
        has_matching_standard_charge=False,
    )

    assert orchestrator_module._serialize_claim_enrichment(enrichment) == {
        "contract": None,
        "payer": {"truepay_payer_id": "payer-1"},
        "general_provisions_analysis": None,
    }

    enrichment.has_matching_standard_charge = True
    assert orchestrator_module._serialize_claim_enrichment(enrichment)["contract"] == {
        "id": "contract-1",
        "contract_name": "Contract A",
    }

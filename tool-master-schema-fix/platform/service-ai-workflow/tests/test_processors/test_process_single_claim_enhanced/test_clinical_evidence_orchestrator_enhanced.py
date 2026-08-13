"""Tests for enhanced clinical evidence analyzers."""

import importlib
from types import SimpleNamespace

import pytest
from haystack.dataclasses import ChatMessage

mod = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced.clinical.analyzers"
)


def test_denial_to_prompt_context_truncates_and_defaults():
    """Claim id + denial summary should be extracted with truncation."""
    claim_id, denial_summary = mod._denial_to_prompt_context(
        {
            "claim_id": "C1",
            "claims_info": "x" * 700,
        }
    )
    assert claim_id == "C1"
    assert denial_summary.endswith("...")
    assert len(denial_summary) == 503

    claim_id2, denial_summary2 = mod._denial_to_prompt_context({})
    assert claim_id2 == ""
    assert denial_summary2 == ""


def test_validate_bundle_accepts_dict_and_object():
    """Parsed outputs should normalize into enhanced bundle schema."""
    b1 = mod._validate_bundle({"analysis": "Narrative 1"}, claim_id="C1", source="hopi")
    assert b1.claim_id == "C1"
    assert b1.source == "hopi"
    assert b1.narrative_summary == "Narrative 1"
    assert b1.service_line_evidence == []

    obj = SimpleNamespace(analysis="Narrative 2")
    b2 = mod._validate_bundle(obj, claim_id="C2", source="orders")
    assert b2.claim_id == "C2"
    assert b2.source == "orders"
    assert b2.narrative_summary == "Narrative 2"


def test_build_retry_generator_handles_optional_output_model(monkeypatch):
    """Generator builder should allow missing output model without response_format."""
    captured = {}

    def _fake_generator(**kwargs):
        captured.update(kwargs)
        return SimpleNamespace()

    monkeypatch.setattr(mod, "RetryableChatGenerator", _fake_generator)
    mod._build_retry_generator()
    assert captured["generation_kwargs"] is None


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("node_cls", "field_name", "source"),
    [
        (mod.HopiEnhancedAgentNode, "hopi", "hopi"),
        (mod.PhysicalExamEnhancedAgentNode, "phys_ex", "physical_exam"),
        (mod.DapEnhancedAgentNode, "dap", "dap"),
        (mod.OrdersEnhancedAgentNode, "orders", "orders"),
        (mod.ClinicalNotesEnhancedAgentNode, "clinical_notes", "clinical_notes"),
    ],
)
async def test_each_enhanced_analyzer_run_async_happy_path(
    monkeypatch, node_cls, field_name, source
):
    """Each analyzer should preserve the DS-style {analysis: ...} contract."""

    class _FakeLLM:
        async def run_async(self, **kwargs):
            return {
                "replies": [
                    ChatMessage.from_assistant(f'{{"analysis":"{source} narrative"}}')
                ]
            }

    node = node_cls(llm_generator=_FakeLLM())
    monkeypatch.setattr(
        node,
        "prompt_builder",
        SimpleNamespace(run=lambda **_: {"prompt": "user prompt"}),
    )

    kwargs = {
        "service_date": "2024-01-01",
        field_name: "section data",
        "denial": {"claim_id": "C-100", "claims_info": "summary"},
    }
    out = await node.run_async(**kwargs)
    assert out["clinical_evidence"] == {"analysis": f"{source} narrative"}


def test_run_sync_is_unsupported_for_all_analyzers():
    """Sync run variants should fail fast."""
    nodes_and_kwargs = [
        (mod.HopiEnhancedAgentNode(llm_generator=SimpleNamespace()), {"hopi": "x"}),
        (
            mod.PhysicalExamEnhancedAgentNode(llm_generator=SimpleNamespace()),
            {"phys_ex": "x"},
        ),
        (mod.DapEnhancedAgentNode(llm_generator=SimpleNamespace()), {"dap": "x"}),
        (mod.OrdersEnhancedAgentNode(llm_generator=SimpleNamespace()), {"orders": "x"}),
        (
            mod.ClinicalNotesEnhancedAgentNode(llm_generator=SimpleNamespace()),
            {"clinical_notes": "x"},
        ),
    ]
    for node, extra in nodes_and_kwargs:
        with pytest.raises(NotImplementedError, match="only supports async execution"):
            node.run(
                service_date="2024-01-01",
                denial={"claim_id": "C1", "claims_info": "summary"},
                **extra,
            )

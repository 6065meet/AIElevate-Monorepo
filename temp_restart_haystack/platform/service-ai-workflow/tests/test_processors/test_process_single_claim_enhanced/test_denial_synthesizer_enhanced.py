"""Tests for enhanced denial synthesizer component."""

import importlib
from types import SimpleNamespace

import pytest
from haystack.dataclasses import ChatMessage

mod = importlib.import_module(
    "app.pipelines.process_single_claim_enhanced." "denial_synthesizer_enhanced"
)
DenialSynthesizerEnhancedNode = mod.DenialSynthesizerEnhancedNode
DenialEnhanced = mod.DenialEnhanced


def _valid_denial_payload() -> dict:
    return {
        "claims_info": "Claim-level denial summary",
        "denied_service_lines": [
            {
                "reference_id": "R1",
                "denial_category": "medical_necessity",
                "denial_root_cause": "medical_necessity",
                "carc_codes": ["50"],
                "rarc_codes": ["N30"],
                "analysis": "No policy support documented.",
            }
        ],
    }


def test_run_sync_unsupported():
    """Sync run should fail fast."""
    node = DenialSynthesizerEnhancedNode(llm_generator=SimpleNamespace())
    with pytest.raises(NotImplementedError, match="only supports async execution"):
        node.run(claim_id="C1", service_lines=[{}])


@pytest.mark.asyncio
async def test_run_async_rejects_empty_service_lines():
    """Service lines are required for synthesis."""
    node = DenialSynthesizerEnhancedNode(llm_generator=SimpleNamespace())
    with pytest.raises(ValueError, match="service_lines cannot be empty"):
        await node.run_async(claim_id="C1", service_lines=[])


@pytest.mark.asyncio
async def test_run_async_validates_dict_payload_and_injects_claim_id(monkeypatch):
    """Dict parsed_result should be validated and claim_id overridden from input."""

    class _FakeLLM:
        async def run_async(self, **kwargs):
            return {
                "replies": [
                    ChatMessage.from_assistant(
                        DenialEnhanced(
                            claim_id="OLD",
                            **_valid_denial_payload(),
                        ).model_dump_json()
                    )
                ]
            }

    node = DenialSynthesizerEnhancedNode(llm_generator=_FakeLLM())
    monkeypatch.setattr(
        node, "prompt_builder", SimpleNamespace(run=lambda **_: {"prompt": "u"})
    )

    out = await node.run_async(claim_id="CLAIM-123", service_lines=[{"x": 1}])
    denial = out["denial"]
    assert isinstance(denial, DenialEnhanced)
    assert denial.claim_id == "CLAIM-123"
    assert denial.claims_info == "Claim-level denial summary"


@pytest.mark.asyncio
async def test_run_async_accepts_model_payload_and_overrides_claim_id(monkeypatch):
    """Model parsed_result path should also enforce input claim_id."""

    class _FakeLLM:
        async def run_async(self, **kwargs):
            return {
                "replies": [
                    ChatMessage.from_assistant(
                        DenialEnhanced(
                            claim_id="OLD",
                            **_valid_denial_payload(),
                        ).model_dump_json()
                    )
                ]
            }

    node = DenialSynthesizerEnhancedNode(llm_generator=_FakeLLM())
    monkeypatch.setattr(
        node, "prompt_builder", SimpleNamespace(run=lambda **_: {"prompt": "u"})
    )

    out = await node.run_async(claim_id="NEW", service_lines=[{"x": 1}])
    assert out["denial"].claim_id == "NEW"


@pytest.mark.asyncio
async def test_run_async_propagates_structured_completion_error(monkeypatch):
    """Structured completion failures should bubble up directly."""

    class _FakeLLM:
        async def run_async(self, **kwargs):
            raise ValueError("structured output failed")

    node = DenialSynthesizerEnhancedNode(llm_generator=_FakeLLM())
    monkeypatch.setattr(
        node, "prompt_builder", SimpleNamespace(run=lambda **_: {"prompt": "u"})
    )

    with pytest.raises(ValueError, match="structured output failed"):
        await node.run_async(claim_id="C1", service_lines=[{"x": 1}])

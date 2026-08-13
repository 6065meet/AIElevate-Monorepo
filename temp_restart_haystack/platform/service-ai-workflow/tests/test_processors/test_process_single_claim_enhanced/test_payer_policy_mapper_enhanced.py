"""Tests for enhanced-local payer policy mapper."""

from types import SimpleNamespace

import pytest
from haystack.dataclasses import ChatMessage

from app.pipelines.process_single_claim_enhanced.payer_policy_mapper_enhanced import (  # noqa: E501
    PayerPolicyMapperEnhancedNode,
)


def test_run_sync_unsupported():
    """Sync run should fail fast."""
    node = PayerPolicyMapperEnhancedNode(llm_generator=SimpleNamespace())
    with pytest.raises(NotImplementedError, match="only supports async execution"):
        node.run(payer_name="Aetna")


@pytest.mark.asyncio
async def test_run_async_returns_validated_mapping(monkeypatch):
    """Structured completion should validate into PayerPolicyMapping."""

    class _FakeLLM:
        async def run_async(self, **kwargs):
            return {
                "replies": [
                    ChatMessage.from_assistant(
                        '{"policy_name":"Aetna","category":"commercial_other",'
                        '"reason":"Alias clearly maps to Aetna."}'
                    )
                ]
            }

    node = PayerPolicyMapperEnhancedNode(llm_generator=_FakeLLM())
    monkeypatch.setattr(
        node, "prompt_builder", SimpleNamespace(run=lambda **_: {"prompt": "user"})
    )

    out = await node.run_async(
        payer_name="Aetna Better Health",
        payer_alias="Aetna",
    )

    mapping = out["mapping"]
    assert mapping.policy_name == "Aetna"
    assert mapping.category == "commercial_other"

"""Tests for build_corpus gateway components."""

import asyncio
import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.models.build_corpus import (
    AugmentedPlan,
    AugmentedPlanData,
    RawPlan,
)
from app.pipelines.build_corpus.gateways import (
    PLAN_CORPUS_INDEX,
    AugmentAndIndexNode,
    _build_doc_text,
    _build_user_prompt,
    _fallback_augmentation,
)

# ── helpers ──────────────────────────────────────────────────────────────────


def make_plan(id="p1", name="Aetna Medicare PPO", payer_name="Aetna"):
    """Return a minimal RawPlan for use in tests."""
    return RawPlan(id=id, name=name, payer_name=payer_name)


def make_aug_data():
    """Return a populated AugmentedPlanData for use in tests."""
    return AugmentedPlanData(
        description="A Medicare Advantage plan from Aetna.",
        keywords=["aetna", "medicare", "ppo"],
    )


def make_augmented(plan=None, aug=None):
    """Return an AugmentedPlan combining a RawPlan and AugmentedPlanData."""
    plan = plan or make_plan()
    aug = aug or make_aug_data()
    return AugmentedPlan(
        original=plan,
        augmented=aug,
        doc_text=_build_doc_text(plan, aug),
    )


# ── pure utility functions ────────────────────────────────────────────────────


class TestBuildUserPrompt:
    """Tests for the _build_user_prompt module-level helper."""

    def test_substitutes_plan_name_and_payer(self):
        """Prompt should contain both the plan name and payer name."""
        plan = make_plan(name="UHC Commercial", payer_name="UnitedHealth")
        prompt = _build_user_prompt(plan)
        assert "UHC Commercial" in prompt
        assert "UnitedHealth" in prompt

    def test_uses_unknown_payer_when_payer_name_none(self):
        """Prompt should fall back to 'Unknown Payer' when payer_name is None."""
        plan = RawPlan(id="p1", name="Some Plan", payer_name=None)
        prompt = _build_user_prompt(plan)
        assert "Unknown Payer" in prompt


class TestBuildDocText:
    """Tests for the _build_doc_text module-level helper."""

    def test_combines_name_payer_description_keywords(self):
        """Doc text should contain name, payer, description, and keywords."""
        plan = make_plan(name="Aetna HMO", payer_name="Aetna")
        aug = make_aug_data()
        text = _build_doc_text(plan, aug)
        assert "Aetna HMO" in text
        assert "Aetna" in text
        assert aug.description in text
        assert "medicare" in text

    def test_handles_none_payer_name(self):
        """Doc text should not contain the literal string 'None'."""
        plan = RawPlan(id="p1", name="Plan X", payer_name=None)
        aug = make_aug_data()
        text = _build_doc_text(plan, aug)
        assert "Plan X" in text
        assert "None" not in text

    def test_no_double_spaces(self):
        """Doc text should have no consecutive spaces."""
        plan = RawPlan(id="p1", name="Plan", payer_name=None)
        aug = AugmentedPlanData(description="desc", keywords=[])
        text = _build_doc_text(plan, aug)
        assert "  " not in text


class TestFallbackAugmentation:
    """Tests for the _fallback_augmentation module-level helper."""

    def test_returns_augmented_plan_with_fallback_description(self):
        """Fallback result should be an AugmentedPlan with 'Fallback' in description."""
        plan = make_plan()
        result = _fallback_augmentation(plan)
        assert isinstance(result, AugmentedPlan)
        assert "Fallback" in result.augmented.description
        assert result.original is plan

    def test_doc_text_contains_plan_name(self):
        """Fallback doc_text should include both the plan name and payer name."""
        plan = make_plan(name="Cigna PPO", payer_name="Cigna")
        result = _fallback_augmentation(plan)
        assert "Cigna PPO" in result.doc_text
        assert "Cigna" in result.doc_text


class TestPlanToDoc:
    """Tests for AugmentAndIndexNode._plan_to_doc static method."""

    def test_structure(self):
        """Document dict should have the expected _id and body keys."""
        aug = make_augmented()
        doc = AugmentAndIndexNode._plan_to_doc(aug)
        assert doc["_id"] == aug.original.id
        assert doc["body"]["original_id"] == aug.original.id
        assert doc["body"]["original_name"] == aug.original.name
        assert doc["body"]["doc_text"] == aug.doc_text
        assert "category" not in doc["body"]
        assert "augmented" not in doc["body"]
        assert "original" not in doc["body"]


# ── AugmentAndIndexNode ───────────────────────────────────────────────────────


class TestAugmentAndIndexNode:
    """Tests for AugmentAndIndexNode.run_async."""

    def test_default_index_name(self):
        """Node should default to PLAN_CORPUS_INDEX."""
        node = AugmentAndIndexNode()
        assert node.index == PLAN_CORPUS_INDEX

    def test_run_raises_not_implemented(self):
        """Synchronous run() must raise NotImplementedError."""
        node = AugmentAndIndexNode()
        with pytest.raises(NotImplementedError):
            node.run(plans=[])

    def test_empty_plans_returns_empty_result(self):
        """Empty plan list should return status EMPTY with zero indexed_count."""
        node = AugmentAndIndexNode()
        result = asyncio.run(node.run_async(plans=[]))
        assert result["result"].indexed_count == 0
        assert result["result"].status == "EMPTY"

    def test_successful_run_indexes_all_plans(self):
        """All augmented plans should be indexed and status should be SUCCESS."""
        mock_es = AsyncMock()
        mock_es.bulk_update_documents = AsyncMock(return_value={"failed": 0})
        mock_es.close = AsyncMock()

        augmented = make_augmented()

        node = AugmentAndIndexNode(data_client=mock_es, batch_size=10)
        with patch.object(
            node, "_augment_with_fallback", new=AsyncMock(return_value=augmented)
        ):
            result = asyncio.run(
                node.run_async(plans=[make_plan("p1"), make_plan("p2")])
            )

        assert result["result"].indexed_count == 2
        assert result["result"].status == "SUCCESS"

    def test_partial_failure_reflected_in_status(self):
        """Bulk write failures should produce PARTIAL_FAILURE status."""
        mock_es = AsyncMock()
        mock_es.bulk_update_documents = AsyncMock(return_value={"failed": 1})
        mock_es.close = AsyncMock()

        augmented = make_augmented()

        node = AugmentAndIndexNode(data_client=mock_es, batch_size=10)
        with patch.object(
            node, "_augment_with_fallback", new=AsyncMock(return_value=augmented)
        ):
            result = asyncio.run(
                node.run_async(plans=[make_plan("p1"), make_plan("p2")])
            )

        assert result["result"].status == "PARTIAL_FAILURE"

    def test_bulk_index_failure_returns_zero_indexed(self):
        """ES exception during bulk write should yield 0 indexed and PARTIAL_FAILURE."""
        mock_es = AsyncMock()
        mock_es.bulk_update_documents = AsyncMock(side_effect=Exception("ES down"))
        mock_es.close = AsyncMock()

        augmented = make_augmented()

        node = AugmentAndIndexNode(data_client=mock_es, batch_size=10)
        with patch.object(
            node, "_augment_with_fallback", new=AsyncMock(return_value=augmented)
        ):
            result = asyncio.run(node.run_async(plans=[make_plan("p1")]))

        assert result["result"].indexed_count == 0
        assert result["result"].status == "PARTIAL_FAILURE"

    def test_llm_failure_uses_fallback(self):
        """When _augment_single raises, fallback doc is still indexed."""
        mock_es = AsyncMock()
        mock_es.bulk_update_documents = AsyncMock(return_value={"failed": 0})
        mock_es.close = AsyncMock()

        plan = make_plan()
        node = AugmentAndIndexNode(data_client=mock_es, batch_size=10)

        with patch.object(
            node, "_augment_single", new=AsyncMock(side_effect=ValueError("LLM failed"))
        ):
            result = asyncio.run(node.run_async(plans=[plan]))

        # fallback still produces a doc and it gets indexed
        assert result["result"].indexed_count == 1

    def test_batching_flushes_multiple_times(self):
        """With batch_size=1, each plan triggers its own bulk write."""
        mock_es = AsyncMock()
        mock_es.bulk_update_documents = AsyncMock(return_value={"failed": 0})
        mock_es.close = AsyncMock()

        augmented = make_augmented()

        node = AugmentAndIndexNode(data_client=mock_es, batch_size=1)
        with patch.object(
            node, "_augment_with_fallback", new=AsyncMock(return_value=augmented)
        ):
            asyncio.run(
                node.run_async(
                    plans=[make_plan("p1"), make_plan("p2"), make_plan("p3")]
                )
            )

        assert mock_es.bulk_update_documents.await_count == 3

    def test_es_close_called_when_no_data_client(self):
        """es.close() should be called in the finally block with no data_client."""
        mock_es = AsyncMock()
        mock_es.bulk_update_documents = AsyncMock(return_value={"failed": 0})
        mock_es.close = AsyncMock()

        augmented = make_augmented()

        with patch(
            "app.pipelines.build_corpus.gateways.DataServiceClient",
            return_value=mock_es,
        ):
            node = AugmentAndIndexNode()  # no data_client
            with patch.object(
                node, "_augment_with_fallback", new=AsyncMock(return_value=augmented)
            ):
                asyncio.run(node.run_async(plans=[make_plan()]))

        mock_es.close.assert_awaited_once()


# ── _augment_with_fallback ────────────────────────────────────────────────────


class TestAugmentWithFallback:
    """Tests for AugmentAndIndexNode._augment_with_fallback."""

    def test_success_returns_augmented_plan(self):
        """When _augment_single succeeds, an AugmentedPlan should be returned."""
        aug_data = make_aug_data()
        node = AugmentAndIndexNode()
        with patch.object(
            node, "_augment_single", new=AsyncMock(return_value=aug_data)
        ):
            result = asyncio.run(node._augment_with_fallback(make_plan()))
        assert isinstance(result, AugmentedPlan)
        assert result.augmented is aug_data
        assert result.original.id == "p1"

    def test_success_builds_doc_text(self):
        """The doc_text on the returned AugmentedPlan should be non-empty."""
        aug_data = make_aug_data()
        node = AugmentAndIndexNode()
        with patch.object(
            node, "_augment_single", new=AsyncMock(return_value=aug_data)
        ):
            result = asyncio.run(node._augment_with_fallback(make_plan()))
        assert len(result.doc_text) > 0

    def test_failure_returns_fallback_plan(self):
        """When _augment_single raises, a fallback AugmentedPlan should be returned."""
        node = AugmentAndIndexNode()
        with patch.object(
            node,
            "_augment_single",
            new=AsyncMock(side_effect=RuntimeError("LLM error")),
        ):
            result = asyncio.run(node._augment_with_fallback(make_plan()))
        assert isinstance(result, AugmentedPlan)
        assert "Fallback" in result.augmented.description

    def test_failure_preserves_original_plan(self):
        """The fallback result should still reference the original RawPlan."""
        plan = make_plan(id="p99", name="My Plan")
        node = AugmentAndIndexNode()
        with patch.object(
            node,
            "_augment_single",
            new=AsyncMock(side_effect=ValueError("parse error")),
        ):
            result = asyncio.run(node._augment_with_fallback(plan))
        assert result.original is plan


# ── _augment_single ───────────────────────────────────────────────────────────


class TestAugmentSingle:
    """Tests for AugmentAndIndexNode._augment_single."""

    def test_successful_llm_response_returns_augmented_data(self):
        """A valid JSON LLM response should be parsed into AugmentedPlanData."""
        mock_gen = AsyncMock()
        mock_response = MagicMock()
        mock_response.choices[0].message.content = json.dumps(
            {
                "description": "A Medicare Advantage plan.",
                "keywords": ["medicare", "aetna", "ppo"],
            }
        )
        mock_gen.run_chat_completions_async = AsyncMock(return_value=mock_response)

        node = AugmentAndIndexNode(generator=mock_gen)
        result = asyncio.run(node._augment_single(make_plan()))

        assert result.description == "A Medicare Advantage plan."
        assert "medicare" in result.keywords

    def test_empty_llm_content_raises_value_error(self):
        """Empty response content should raise ValueError."""
        mock_gen = AsyncMock()
        mock_response = MagicMock()
        mock_response.choices[0].message.content = ""
        mock_gen.run_chat_completions_async = AsyncMock(return_value=mock_response)

        node = AugmentAndIndexNode(generator=mock_gen)
        with pytest.raises(ValueError, match="empty"):
            asyncio.run(node._augment_single(make_plan()))

    def test_missing_description_raises_value_error(self):
        """LLM response missing the 'description' field should raise ValueError."""
        mock_gen = AsyncMock()
        mock_response = MagicMock()
        mock_response.choices[0].message.content = json.dumps(
            {
                "keywords": ["aetna"],
                # 'description' absent
            }
        )
        mock_gen.run_chat_completions_async = AsyncMock(return_value=mock_response)

        node = AugmentAndIndexNode(generator=mock_gen)
        with pytest.raises(ValueError, match="missing required fields"):
            asyncio.run(node._augment_single(make_plan()))

    def test_missing_keywords_raises_value_error(self):
        """LLM response missing 'keywords' should raise ValueError."""
        mock_gen = AsyncMock()
        mock_response = MagicMock()
        mock_response.choices[0].message.content = json.dumps(
            {
                "description": "A plan.",
                # 'keywords' absent
            }
        )
        mock_gen.run_chat_completions_async = AsyncMock(return_value=mock_response)

        node = AugmentAndIndexNode(generator=mock_gen)
        with pytest.raises(ValueError, match="missing required fields"):
            asyncio.run(node._augment_single(make_plan()))

    def test_llm_uses_correct_system_and_user_messages(self):
        """The generator should be called with system and user messages."""
        mock_gen = AsyncMock()
        mock_response = MagicMock()
        mock_response.choices[0].message.content = json.dumps(
            {
                "description": "desc",
                "keywords": ["k"],
            }
        )
        mock_gen.run_chat_completions_async = AsyncMock(return_value=mock_response)

        plan = make_plan(name="Test Plan", payer_name="Test Payer")
        node = AugmentAndIndexNode(generator=mock_gen)
        asyncio.run(node._augment_single(plan))

        call_kwargs = mock_gen.run_chat_completions_async.call_args[1]
        messages = call_kwargs["messages"]
        roles = [m["role"] for m in messages]
        assert "system" in roles
        assert "user" in roles
        user_content = next(m["content"] for m in messages if m["role"] == "user")
        assert "Test Plan" in user_content


# ── _bulk_index ───────────────────────────────────────────────────────────────


class TestBulkIndex:
    """Tests for AugmentAndIndexNode._bulk_index."""

    def test_empty_plans_returns_zero_counts(self):
        """Empty plan list should return (0, 0) without calling ES."""
        mock_es = AsyncMock()
        node = AugmentAndIndexNode()
        indexed, failed = asyncio.run(node._bulk_index(mock_es, []))
        assert indexed == 0
        assert failed == 0
        mock_es.bulk_update_documents.assert_not_awaited()

    def test_bulk_index_success_with_failed_key(self):
        """Response with 'failed' key should compute indexed = len - failed."""
        mock_es = AsyncMock()
        mock_es.bulk_update_documents = AsyncMock(return_value={"failed": 1})

        aug = make_augmented()
        aug2 = make_augmented()
        node = AugmentAndIndexNode(data_client=mock_es)
        indexed, failed = asyncio.run(node._bulk_index(mock_es, [aug, aug2]))
        assert failed == 1
        assert indexed == 1  # 2 docs - 1 failed

    def test_bulk_index_success_without_failed_key(self):
        """Response without 'failed' key should return (len(docs), 0)."""
        mock_es = AsyncMock()
        mock_es.bulk_update_documents = AsyncMock(return_value={"other_key": "data"})

        aug = make_augmented()
        node = AugmentAndIndexNode(data_client=mock_es)
        aug2 = make_augmented()
        indexed, failed = asyncio.run(node._bulk_index(mock_es, [aug, aug2]))
        assert indexed == 2
        assert failed == 0

    def test_bulk_index_exception_returns_zero_indexed(self):
        """ES exception during bulk write should return (0, len(plans))."""
        mock_es = AsyncMock()
        mock_es.bulk_update_documents = AsyncMock(
            side_effect=Exception("ES connection lost")
        )

        aug = make_augmented()
        node = AugmentAndIndexNode(data_client=mock_es)
        aug2 = make_augmented()
        indexed, failed = asyncio.run(node._bulk_index(mock_es, [aug, aug2]))
        assert indexed == 0
        assert failed == 2

"""Tests for MappingEvaluatorNode plan-mapping processor."""

import asyncio

import pytest
from haystack.dataclasses import Document

from app.models.plan_mapping import MappingResult
from app.pipelines.plan_mapping.processors.mapping_evaluator import (
    MappingEvaluatorNode,
)

# ── __init__ ──────────────────────────────────────────────────────────────────


class TestMappingEvaluatorNodeInit:
    """Tests for MappingEvaluatorNode.__init__."""

    def test_default_threshold(self):
        """Default confidence threshold should be 1.0."""
        node = MappingEvaluatorNode()
        assert node.threshold == 1.0

    def test_custom_threshold_stored(self):
        """A custom threshold should be stored on the instance."""
        node = MappingEvaluatorNode(threshold=0.75)
        assert node.threshold == 0.75


# ── run / run_async ───────────────────────────────────────────────────────────


class TestMappingEvaluatorNodeRun:
    """Tests for MappingEvaluatorNode.run (sync stub) and run_async."""

    def test_run_raises_not_implemented(self):
        """Synchronous run() must raise NotImplementedError."""
        node = MappingEvaluatorNode()
        with pytest.raises(NotImplementedError):
            node.run(documents=[], raw_plan_name="test")

    def test_run_async_empty_docs_returns_no_match(self):
        """Empty document list should produce a NO_MATCH result."""
        node = MappingEvaluatorNode()
        result = asyncio.run(
            node.run_async(documents=[], raw_plan_name="Aetna Medicare PPO")
        )
        mapping = result["result"]
        assert isinstance(mapping, MappingResult)
        assert mapping.status == "NO_MATCH"
        assert mapping.score == 0.0
        assert mapping.raw_plan_name == "Aetna Medicare PPO"

    def test_run_async_no_match_preserves_optional_fields(self):
        """payer_number_id should be preserved on NO_MATCH."""
        node = MappingEvaluatorNode()
        result = asyncio.run(
            node.run_async(
                documents=[],
                raw_plan_name="Plan X",
                payer_number_id="PN001",
            )
        )
        mapping = result["result"]
        assert mapping.payer_number_id == "PN001"

    def test_run_async_high_score_returns_success(self):
        """Top document with score >= threshold should produce a SUCCESS result."""
        doc = Document(
            content="Aetna Medicare PPO plan",
            meta={"plan_id": "p1", "plan_name": "Aetna Medicare PPO"},
            score=5.0,
        )
        node = MappingEvaluatorNode(threshold=1.0)
        result = asyncio.run(
            node.run_async(documents=[doc], raw_plan_name="Aetna Medicare PPO")
        )
        mapping = result["result"]
        assert mapping.status == "SUCCESS"
        assert mapping.score == 5.0
        assert mapping.plan_id == "p1"
        assert mapping.plan_name == "Aetna Medicare PPO"

    def test_run_async_score_equal_to_threshold_is_success(self):
        """Score exactly equal to threshold should be SUCCESS (>=, not >)."""
        doc = Document(
            content="Plan A",
            meta={"plan_id": "p2", "plan_name": "Plan A"},
            score=1.0,
        )
        node = MappingEvaluatorNode(threshold=1.0)
        result = asyncio.run(node.run_async(documents=[doc], raw_plan_name="Plan A"))
        assert result["result"].status == "SUCCESS"

    def test_run_async_low_score_returns_needs_review(self):
        """Top document with score < threshold should produce a NEEDS_REVIEW result."""
        doc = Document(
            content="Cigna HMO plan",
            meta={"plan_id": "p3", "plan_name": "Cigna HMO"},
            score=0.5,
        )
        node = MappingEvaluatorNode(threshold=1.0)
        result = asyncio.run(node.run_async(documents=[doc], raw_plan_name="Cigna HMO"))
        mapping = result["result"]
        assert mapping.status == "NEEDS_REVIEW"
        assert mapping.score == 0.5

    def test_run_async_none_score_treated_as_zero(self):
        """A document with score=None should default to 0.0 and be NEEDS_REVIEW."""
        doc = Document(
            content="Unknown Plan",
            meta={"plan_id": "p4", "plan_name": "Unknown"},
            score=None,
        )
        node = MappingEvaluatorNode(threshold=1.0)
        result = asyncio.run(
            node.run_async(documents=[doc], raw_plan_name="Unknown Plan")
        )
        mapping = result["result"]
        assert mapping.score == 0.0
        assert mapping.status == "NEEDS_REVIEW"

    def test_run_async_uses_first_document_only(self):
        """Only the first (highest-ranked) document should be evaluated."""
        high_doc = Document(
            content="High Match",
            meta={"plan_id": "first", "plan_name": "First Plan"},
            score=8.0,
        )
        low_doc = Document(
            content="Low Match",
            meta={"plan_id": "second", "plan_name": "Second Plan"},
            score=0.1,
        )
        node = MappingEvaluatorNode(threshold=1.0)
        result = asyncio.run(
            node.run_async(documents=[high_doc, low_doc], raw_plan_name="Query")
        )
        assert result["result"].plan_id == "first"
        assert result["result"].score == 8.0

    def test_run_async_result_preserves_raw_plan_name(self):
        """The raw_plan_name should be echoed back in the MappingResult."""
        doc = Document(
            content="Plan", meta={"plan_id": "p5", "plan_name": "Plan"}, score=2.0
        )
        node = MappingEvaluatorNode()
        result = asyncio.run(
            node.run_async(documents=[doc], raw_plan_name="Exact Plan Name")
        )
        assert result["result"].raw_plan_name == "Exact Plan Name"

    def test_run_async_custom_threshold_affects_status(self):
        """With a lower threshold, the same score may produce SUCCESS."""
        doc = Document(
            content="Plan",
            meta={"plan_id": "p6", "plan_name": "Plan"},
            score=0.7,
        )
        strict_node = MappingEvaluatorNode(threshold=1.0)
        lenient_node = MappingEvaluatorNode(threshold=0.5)

        strict_result = asyncio.run(
            strict_node.run_async(documents=[doc], raw_plan_name="Plan")
        )
        lenient_result = asyncio.run(
            lenient_node.run_async(documents=[doc], raw_plan_name="Plan")
        )

        assert strict_result["result"].status == "NEEDS_REVIEW"
        assert lenient_result["result"].status == "SUCCESS"

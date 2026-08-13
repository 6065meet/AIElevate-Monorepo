"""Mapping evaluator for the plan-mapping workflow.

This processor interprets retrieved plan-corpus matches and produces the final
mapping decision based on a confidence threshold.
"""

from typing import Any

from haystack.dataclasses import Document

from app.models.plan_mapping import MappingResult
from app.observability import described_component as component


@component
class MappingEvaluatorNode:
    """Evaluate retrieved documents and produce a final mapping decision."""

    def __init__(self, threshold: float = 1.0) -> None:
        """Initialize the evaluator with a score threshold."""
        self.threshold = threshold

    @component.output_types(result=MappingResult)
    def run(
        self,
        documents: list[Document],
        raw_plan_name: str,
        payer_number_id: str | None = None,
    ) -> dict[str, Any]:
        """Sync stub that enforces async execution."""
        raise NotImplementedError(
            "MappingEvaluatorNode only supports async execution. "
            "Use run_async() or add this component to an AsyncPipeline."
        )

    @component.output_types(result=MappingResult)
    async def run_async(
        self,
        documents: list[Document],
        raw_plan_name: str,
        payer_number_id: str | None = None,
    ) -> dict[str, Any]:
        """Pick the top document and apply the confidence threshold."""
        if not documents:
            return {
                "result": MappingResult(
                    status="NO_MATCH",
                    score=0.0,
                    raw_plan_name=raw_plan_name,
                    payer_number_id=payer_number_id,
                )
            }

        top_doc = documents[0]
        score = top_doc.score if top_doc.score is not None else 0.0
        status = "SUCCESS" if score >= self.threshold else "NEEDS_REVIEW"

        return {
            "result": MappingResult(
                plan_id=top_doc.meta.get("plan_id"),
                plan_name=top_doc.meta.get("plan_name"),
                score=score,
                status=status,
                raw_plan_name=raw_plan_name,
                payer_number_id=payer_number_id,
            )
        }

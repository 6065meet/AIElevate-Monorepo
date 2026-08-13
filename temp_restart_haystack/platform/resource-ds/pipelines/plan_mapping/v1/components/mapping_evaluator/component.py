import logging
from typing import List, Optional

from haystack import component
from ...models import MappingResult
from haystack.dataclasses import Document

logger = logging.getLogger(__name__)


@component
class MappingEvaluator:
    """
    A Haystack component that evaluates the retrieved documents and
    produces a final mapping decision with a confidence status.
    """

    def __init__(self, threshold: float = 0.5):
        """
        :param threshold: The score threshold below which a match is marked for review.
        """
        self.threshold = threshold

    @component.output_types(result=MappingResult)
    def run(
        self,
        documents: List[Document],
        raw_plan_name: str,
        payer_number_id: Optional[str] = None,
        insurance_type_code: Optional[str] = None,
    ):
        """
        Evaluates the list of documents and returns the best match.
        """
        if not documents:
            return {
                "result": MappingResult(
                    status="NO_MATCH",
                    score=0.0,
                    raw_plan_name=raw_plan_name,
                    payer_number_id=payer_number_id,
                    insurance_type_code=insurance_type_code,
                )
            }

        # Elasticsearch scores are not normalized 0-1 by default.
        # For now, we'll take the top hit and apply a placeholder threshold logic.
        # In a real production system, we'd use script_score or a calibrated model.

        top_doc = documents[0]
        score = top_doc.score if top_doc.score is not None else 0.0

        # Simple heuristic: if the top score is very low, it's a poor match.
        # Note: ES BM25 scores are typically > 1.0 for good matches.
        # This threshold will need tuning based on production data.

        status = "SUCCESS" if score >= self.threshold else "NEEDS_REVIEW"

        return {
            "result": MappingResult(
                plan_id=top_doc.meta.get("plan_id"),
                plan_name=top_doc.meta.get("plan_name"),
                score=score,
                status=status,
                raw_plan_name=raw_plan_name,
                payer_number_id=payer_number_id,
                insurance_type_code=insurance_type_code,
            )
        }

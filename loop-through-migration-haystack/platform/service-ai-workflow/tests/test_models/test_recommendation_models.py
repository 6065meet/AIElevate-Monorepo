"""Tests for the recommendation and remediation Pydantic models."""

import pytest
from pydantic import ValidationError

from app.models.recommendation import (
    ClaimAnalysisBlock,
    ClaimFrontendRecommendation,
    FinalServiceLineChange,
    FinalServiceLineRecommendations,
    Updated837,
)


def test_final_service_line_change_requires_fields():
    """Require service_line_id and instruction."""
    with pytest.raises(ValidationError):
        FinalServiceLineChange()


def test_final_service_line_change_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        FinalServiceLineChange(
            service_line_id="L1",
            instruction="Add modifier 59.",
            extra_field="nope",
        )


def test_final_service_line_recommendations_requires_items():
    """Require items list for FinalServiceLineRecommendations."""
    with pytest.raises(ValidationError):
        FinalServiceLineRecommendations()


def test_final_service_line_recommendations_accepts_items():
    """Accept items of FinalServiceLineChange."""
    recs = FinalServiceLineRecommendations(
        items=[FinalServiceLineChange(service_line_id="L1", instruction="Do X.")]
    )
    assert recs.items[0].service_line_id == "L1"


def test_final_service_line_recommendations_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        FinalServiceLineRecommendations(
            items=[FinalServiceLineChange(service_line_id="L1", instruction="Do X.")],
            extra_field="nope",
        )


def test_updated_837_requires_updated_837_field():
    """Require updated_837 field."""
    with pytest.raises(ValidationError):
        Updated837()


def test_updated_837_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        Updated837(updated_837="same", extra_field="nope")


def test_claim_analysis_block_requires_fields():
    """Require instructions and rationale."""
    with pytest.raises(ValidationError):
        ClaimAnalysisBlock()


def test_claim_analysis_block_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        ClaimAnalysisBlock(
            instructions="Do X.",
            rationale="Because Y.",
            extra_field="nope",
        )


def test_claim_frontend_recommendation_requires_fields():
    """Require analysis, confidence_score, and summary."""
    with pytest.raises(ValidationError):
        ClaimFrontendRecommendation()


def test_claim_frontend_recommendation_validates_confidence_bounds():
    """Validate confidence_score is between 0 and 1 inclusive."""
    with pytest.raises(ValidationError):
        ClaimFrontendRecommendation(
            analysis=ClaimAnalysisBlock(instructions="Do X.", rationale="Because Y."),
            confidence_score=-0.01,
            summary="Summary.",
        )
    with pytest.raises(ValidationError):
        ClaimFrontendRecommendation(
            analysis=ClaimAnalysisBlock(instructions="Do X.", rationale="Because Y."),
            confidence_score=1.01,
            summary="Summary.",
        )

    ok = ClaimFrontendRecommendation(
        analysis=ClaimAnalysisBlock(instructions="Do X.", rationale="Because Y."),
        confidence_score=0.0,
        summary="Summary.",
    )
    assert ok.confidence_score == 0.0


def test_claim_frontend_recommendation_rejects_extra_fields():
    """Reject extra fields due to extra='forbid'."""
    with pytest.raises(ValidationError):
        ClaimFrontendRecommendation(
            analysis=ClaimAnalysisBlock(instructions="Do X.", rationale="Because Y."),
            confidence_score=0.5,
            summary="Summary.",
            extra_field="nope",
        )

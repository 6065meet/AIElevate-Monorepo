"""Models for claim recommendation and remediation output."""

from pydantic import BaseModel, ConfigDict, Field

# ============================================================================
# Final Service Line Recommendations Models
# ============================================================================


class FinalServiceLineChange(BaseModel):
    """A single final recommendation for a denied service line."""

    model_config = ConfigDict(extra="forbid")

    service_line_id: str = Field(
        ...,
        description="Stable identifier for this service line (e.g., referenceId).",
    )
    instruction: str = Field(
        ...,
        description=(
            "One sentence with clear, explicit instructions on what to change or "
            "what action to take to fix this denied service line."
        ),
    )


class FinalServiceLineRecommendations(BaseModel):
    """Structured list of final one-sentence recommendations per service line."""

    model_config = ConfigDict(extra="forbid")

    items: list[FinalServiceLineChange] = Field(
        ...,
        description="Array of final recommendations, one per denied service line.",
    )


# ============================================================================
# 837 Update Models
# ============================================================================


class Updated837(BaseModel):
    """Wrapper for the final updated 837 document."""

    model_config = ConfigDict(extra="forbid")

    updated_837: str = Field(
        ...,
        description=(
            'The complete updated 837 text, or the exact string "same" if there '
            "are no direct 837 modifications."
        ),
    )


# ============================================================================
# Frontend Recommendation Models
# ============================================================================


class ClaimAnalysisBlock(BaseModel):
    """Breakdown of instructions and rationale for claim resolution."""

    model_config = ConfigDict(extra="forbid")

    instructions: str = Field(
        ...,
        description=(
            "2–3 sentence summary that synthesizes the explicit instructions "
            "to fix this denied claim."
        ),
    )
    rationale: str = Field(
        ...,
        description=(
            "2–3 sentence summary that synthesizes the rationale behind the "
            "instructions to fix this denied claim."
        ),
    )


class ClaimFrontendRecommendation(BaseModel):
    """Final, claim-level object sent to the frontend.

    Summarizes all service line recommendations at the claim level.
    """

    model_config = ConfigDict(extra="forbid")

    analysis: ClaimAnalysisBlock = Field(
        ...,
        description=(
            "Object that breaks down the instructions and rationale behind "
            "the overall recommendation."
        ),
    )
    confidence_score: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description=(
            "Confidence level for this denied claim analysis (0–1, with 1 being "
            "the highest level of confidence)."
        ),
    )
    summary: str = Field(
        ...,
        description=(
            "Concise 3–4 sentence summary that synthesizes all the service line "
            "recommendations to give an overall picture of how to fix the claim."
        ),
    )

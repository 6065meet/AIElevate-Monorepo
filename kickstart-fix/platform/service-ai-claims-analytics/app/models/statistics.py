"""Data models for the Stastics API response."""

from datetime import datetime

from pydantic import BaseModel, Field


class StatisticsResponse(BaseModel):
    """Schema for the response of the statistics."""

    denied_claims: int = Field(..., description="Total number of denied claims.")
    coding_denied_claims: int = Field(
        ..., description="Total number of denied claims that were from coding errors."
    )
    denied_claims_fixed: int = Field(
        ..., description="Total number of denied claims that were fixed."
    )
    denied_claims_resubmitted: int = Field(
        ..., description="Total number of denied claims that were resubmitted."
    )
    ai_predictions: int = Field(
        ..., description="Number of AI-driven predictions made."
    )
    last_updated: datetime = Field(
        ..., description="Timestamp indicating the last update of the digest."
    )

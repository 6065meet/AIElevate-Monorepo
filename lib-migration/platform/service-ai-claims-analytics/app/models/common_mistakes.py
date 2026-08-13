"""Data models for the Common Mistakes API response."""

from datetime import datetime

from pydantic import BaseModel, Field


class Mistake(BaseModel):
    """Represents information given a single common mistake type."""

    mistake_category: str = Field(..., description="Category of the mistake.")
    mistake_description: str = Field(..., description="Description of the mistake.")
    occurrence_count: int = Field(..., description="Number of occurrences.")
    example_claim_id: str = Field(..., description="ID of an example claim.")


class CommonMistakesResponse(BaseModel):
    """Schema for the response of the common mistakes notifications."""

    common_mistakes: list[Mistake] = Field(..., description="List of common mistakes.")
    last_updated: datetime = Field(
        ..., description="Timestamp indicating the last update of the digest."
    )


class CommonMistakesParams(BaseModel):
    """Schema for params passed to common mistakes endpoint."""

    limit: int | None = Field(
        default=10, ge=1, le=100, description="Number of results to return (1-100)."
    )
    offset: int | None = Field(
        default=0, ge=0, description="Number of results to skip before returning data."
    )
    order_by: str | None = Field("occurrence_count", description="Field to sort by.")
    order: str | None = Field(
        "desc", pattern="^(asc|desc)$", description="Sort order: 'asc' or 'desc'."
    )
    mistake_category: str | None = Field(
        None, description="Filter by mistake category."
    )
    mistake_description: str | None = Field(
        None, description="Filter by mistake description."
    )
    occurrence_count: int | None = Field(
        None, description="Filter by exact occurrence count."
    )
    example_claim_id: str | None = Field(
        None, description="Filter by example claim ID."
    )

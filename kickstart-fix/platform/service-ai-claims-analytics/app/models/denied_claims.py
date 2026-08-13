"""Data models for the Denied Claims API response."""

from datetime import datetime

from pydantic import BaseModel, Field


class DeniedClaimsResponse(BaseModel):
    """Schema for the denied claims analytics response ."""

    total_revenue_recovered: float = Field(
        ..., description="Total revenue recovered from resolved denied claims", ge=0
    )
    denied_claims: int = Field(..., description="Total number of denied claims", ge=0)
    denied_claims_fixed: int = Field(
        ..., description="Claims that were successfully corrected", ge=0
    )
    denied_claims_resubmitted: int = Field(
        ..., description="Claims that were denied but successfully resubmitted", ge=0
    )
    last_updated: datetime = Field(..., description="Timestamp of last data refresh")

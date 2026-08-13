"""Data models for the Daily Digest API response."""

from datetime import datetime

from pydantic import BaseModel, Field


class RevenueKPIs(BaseModel):
    """Represents key performance indicators (KPIs) related to revenue collection."""

    cost_to_collection: float = Field(
        ..., description="The cost associated with revenue collection."
    )
    revenue_collection_rate: float = Field(
        ..., description="The percentage of revenue successfully collected."
    )
    accounts_receivable: int = Field(
        ..., description="Total outstanding accounts receivable."
    )


class ClaimStatistics(BaseModel):
    """Represents claim statistics including denied, fixed, and resubmitted claims."""

    denied_claims: int = Field(..., description="Total number of denied claims.")
    denied_claims_fixed: int = Field(
        ..., description="Total number of denied claims that were fixed."
    )
    denied_claims_resubmitted: int = Field(
        ..., description="Total number of denied claims that were resubmitted."
    )


class PlatformPerformance(BaseModel):
    """Represents platform performance metrics related to AI-driven analysis."""

    ai_predictions: int = Field(
        ..., description="Number of AI-driven predictions made."
    )
    common_mistakes_detected: int = Field(
        ..., description="Number of common mistakes detected by AI."
    )


class DailyDigestResponse(BaseModel):
    """Schema for the response of the daily digest notifications."""

    revenue_kpis: RevenueKPIs = Field(
        ..., description="Key performance indicators related to revenue."
    )
    claim_statistics: ClaimStatistics = Field(
        ..., description="Statistics on claim processing and denials."
    )
    platform_performance: PlatformPerformance = Field(
        ..., description="Performance metrics for AI-powered platform features."
    )
    last_updated: datetime = Field(
        ..., description="Timestamp indicating the last update of the digest."
    )

"""Pydantic models for Clinical Orders Agent."""

from pydantic import BaseModel, ConfigDict, Field


class OrdersAnalysis(BaseModel):
    """Clinical Orders analysis output."""
    
    model_config = ConfigDict(extra="forbid")
    
    analysis: str = Field(
        ...,
        description="2-3 paragraph narrative of clinical orders and rationale relevant to denied procedures"
    )

"""Pydantic models for Clinical DAP Agent."""

from pydantic import BaseModel, ConfigDict, Field


class DAPAnalysis(BaseModel):
    """DAP (Diagnosis/Assessment/Plan) clinical analysis output."""
    
    model_config = ConfigDict(extra="forbid")
    
    analysis: str = Field(
        ...,
        description="2-3 paragraph narrative of DAP clinical context relevant to denied procedures"
    )

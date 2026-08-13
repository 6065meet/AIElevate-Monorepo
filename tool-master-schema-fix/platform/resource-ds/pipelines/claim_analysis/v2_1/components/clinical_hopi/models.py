"""Pydantic models for Clinical HOPI Agent."""

from pydantic import BaseModel, ConfigDict, Field


class HOPIAnalysis(BaseModel):
    """HOPI clinical analysis output."""
    
    model_config = ConfigDict(extra="forbid")
    
    analysis: str = Field(
        ...,
        description="2-3 paragraph narrative of History of Present Illness clinical context relevant to denied procedures"
    )

"""Pydantic models for Clinical Physical Exam Agent."""

from pydantic import BaseModel, ConfigDict, Field


class PhysicalExamAnalysis(BaseModel):
    """Physical examination clinical analysis output."""
    
    model_config = ConfigDict(extra="forbid")
    
    analysis: str = Field(
        ...,
        description="2-3 paragraph narrative of physical examination findings relevant to denied procedures"
    )

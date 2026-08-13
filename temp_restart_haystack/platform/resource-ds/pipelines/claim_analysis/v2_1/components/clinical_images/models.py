"""Models for Clinical Images Agent."""

from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class ClinicalImagesAnalysis(BaseModel):
    """Clinical images analysis result.
    
    Attributes:
        enc_ids_analyzed: List of encounter IDs analyzed
        pdfs_processed: Number of PDF documents processed
        images_extracted: Number of clinical images extracted
        analysis: Narrative analysis of clinical imaging documentation
        documentation_quality: Quality assessment (HIGH/MEDIUM/LOW)
        supports_medical_necessity: Whether imaging supports medical necessity
        key_findings: List of key imaging findings
    """
    
    model_config = ConfigDict(extra="forbid")
    
    enc_ids_analyzed: List[str] = Field(
        description="List of encounter IDs that were analyzed",
        default_factory=list,
    )
    
    pdfs_processed: int = Field(
        description="Number of PDF documents successfully processed",
        default=0,
    )
    
    images_extracted: int = Field(
        description="Number of clinical image records found by the upstream extraction step (from stats.image_records_found)",
        default=0,
    )
    
    analysis: str = Field(
        description="2-3 paragraph narrative analysis of clinical imaging documentation quality and findings"
    )
    
    documentation_quality: str = Field(
        description="Documentation quality assessment: HIGH (complete imaging with findings), MEDIUM (partial imaging), LOW (missing/incomplete)"
    )
    
    supports_medical_necessity: bool = Field(
        description="True if imaging documentation supports medical necessity for billed services"
    )
    
    key_findings: List[str] = Field(
        description="List of key imaging findings extracted from documentation",
        default_factory=list,
    )

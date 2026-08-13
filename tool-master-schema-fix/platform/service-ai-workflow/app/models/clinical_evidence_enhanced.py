"""Enhanced clinical evidence models for process_single_claim_enhanced."""

from pydantic import BaseModel, ConfigDict, Field


class ServiceLineEvidenceEnhanced(BaseModel):
    """Evidence mapped to a specific denied service line."""

    model_config = ConfigDict(extra="forbid")

    reference_id: str = Field(...)
    source: str = Field(..., description="Source section (hopi, pe, dap, orders).")
    clinical_snippet: str = Field(...)
    supports_service: bool = Field(...)
    supports_appeal: bool | None = Field(default=None)
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)


class ClinicalEvidenceBundleEnhanced(BaseModel):
    """Per-source enhanced evidence bundle."""

    model_config = ConfigDict(extra="forbid")

    claim_id: str = Field(...)
    source: str = Field(...)
    narrative_summary: str | None = Field(default=None)
    service_line_evidence: list[ServiceLineEvidenceEnhanced] = Field(
        default_factory=list
    )


class MergedClinicalContextEnhanced(BaseModel):
    """Merged enhanced clinical context for all service lines."""

    model_config = ConfigDict(extra="forbid")

    claim_id: str = Field(...)
    overall_clinical_summary: str | None = Field(default=None)
    service_line_evidence: list[ServiceLineEvidenceEnhanced] = Field(
        default_factory=list
    )

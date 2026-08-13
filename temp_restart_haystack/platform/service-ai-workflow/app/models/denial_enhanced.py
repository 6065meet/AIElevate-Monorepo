"""Enhanced denial models for process_single_claim_enhanced."""

from pydantic import BaseModel, ConfigDict, Field


class DeniedServiceLineEnhanced(BaseModel):
    """Enhanced denied service line detail aligned to v2_1 taxonomy."""

    model_config = ConfigDict(extra="forbid")

    reference_id: str = Field(..., description="Stable service-line identifier.")
    denial_category: str = Field(..., description="High-level denial category.")
    denial_root_cause: str = Field(..., description="Specific denial root cause.")
    carc_codes: list[str] = Field(default_factory=list)
    rarc_codes: list[str] = Field(default_factory=list)
    analysis: str = Field(..., description="Line-level denial analysis.")


class DenialEnhanced(BaseModel):
    """Enhanced claim-level denial synthesis output."""

    model_config = ConfigDict(extra="forbid")

    claim_id: str = Field(...)
    claims_info: str = Field(..., description="Claim-level denial reasoning summary.")
    denied_service_lines: list[DeniedServiceLineEnhanced] = Field(default_factory=list)

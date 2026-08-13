"""Models for code validation and frontend output."""

from pydantic import BaseModel, ConfigDict, Field


class CodeMetadata(BaseModel):
    """Metadata for a validated medical code."""

    model_config = ConfigDict(extra="forbid")

    code: str = Field(..., description="The code value (e.g., 'A00', '99213').")
    type: str = Field(..., description="Code type (e.g., 'ICD10', 'CPT4').")
    description: str = Field(..., description="Description of the code.")
    source: str = Field(default="es", description="Source of the metadata.")


class EnrichedServiceLineData(BaseModel):
    """Service line data enriched with code metadata."""

    model_config = ConfigDict(extra="forbid")

    # Preserve all original fields
    svc_line_id: str = Field(..., description="Service line identifier.")
    created_at: str = Field(..., description="Timestamp when created.")
    claim_id: str = Field(..., description="Associated claim ID.")

    # Add original codes for reference
    original_dx_codes: list[str] = Field(
        default_factory=list, description="Original diagnosis codes."
    )
    original_cpt: str | None = Field(default=None, description="Original CPT code.")

    # Metadata lookups
    dx_metadata: dict[str, CodeMetadata] = Field(
        default_factory=dict,
        description="Mapping of DX code to metadata.",
    )
    cpt_metadata: CodeMetadata | None = Field(
        default=None,
        description="Metadata for CPT code.",
    )


class PreparedCodeInput(BaseModel):
    """Deduplicated codes extracted from service line data."""

    model_config = ConfigDict(extra="forbid")

    dx: list[str] = Field(
        default_factory=list, description="Deduplicated ICD-10 codes."
    )
    cpt: list[str] = Field(default_factory=list, description="Deduplicated CPT codes.")

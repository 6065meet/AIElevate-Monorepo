"""Data models for clinical evidence analysis pipeline."""

from pydantic import BaseModel, ConfigDict, Field


class NoteLocation(BaseModel):
    """Location information for a clinical note snippet."""

    source: str | None = Field(
        None,
        description=(
            "Where the snippet comes from, e.g. 'HOPI', 'Physical Exam', "
            "'DAP', 'Orders', 'Progress Note'."
        ),
    )
    encounter_id: str | None = Field(
        None,
        description="Encounter identifier, if available.",
    )
    date: str | None = Field(
        None,
        description="Date of the note, ISO 'YYYY-MM-DD' if available.",
    )
    section: str | None = Field(
        None,
        description="Section header or table name, e.g. 'Assessment & Plan'.",
    )


class ServiceLineEvidence(BaseModel):
    """Clinical evidence relevant to a specific service line."""

    svc_line_id: str = Field(
        ...,
        description="Service line identifier this evidence is relevant to.",
    )
    cpt: str | None = Field(
        None,
        description="CPT/HCPCS code for this line, if known.",
    )
    dx_codes: list[str] = Field(
        default_factory=list,
        description="Relevant diagnosis codes associated with this evidence, if any.",
    )
    policy_criterion: str | None = Field(
        None,
        description=(
            "The coverage / medical necessity criterion this evidence addresses."
        ),
    )
    clinical_snippet: str = Field(
        ...,
        description=(
            "Short quote or paraphrase from the chart that supports or refutes the "
            "billed service."
        ),
    )
    note_location: NoteLocation | None = Field(
        None,
        description="Where in the chart this snippet came from.",
    )
    supports_service: bool = Field(
        ...,
        description=(
            "True if this snippet supports the billed service as reasonable/necessary; "
            "False if it contradicts or undermines it."
        ),
    )
    supports_appeal: bool | None = Field(
        None,
        description=(
            "True if this evidence meaningfully supports overturning the denial."
        ),
    )
    confidence: float | None = Field(
        None,
        ge=0.0,
        le=1.0,
        description=(
            "Model confidence (0–1) that this evidence is correctly interpreted."
        ),
    )


class ClinicalEvidenceBundle(BaseModel):
    """Output of clinical analysis agents for a single claim.

    Represents evidence extracted from a specific clinical source
    (HOPI, physical exam, DAP, or orders).
    """

    model_config = ConfigDict(extra="forbid")

    claim_id: str = Field(..., description="Claim identifier.")
    source: str = Field(
        ...,
        description=("One of 'hopi', 'physical_exam', 'dap', 'orders', or 'merged'."),
    )
    narrative_summary: str | None = Field(
        None,
        description=(
            "Brief summary of clinically important facts related to the denial(s)."
        ),
    )
    service_line_evidence: list[ServiceLineEvidence] = Field(
        default_factory=list,
        description="Evidence entries relevant to specific denied service lines.",
    )


class MergedClinicalContext(BaseModel):
    """Aggregated clinical evidence from all sources.

    Output of clinical evidence aggregation across all clinical
    analysis agents (HOPI, PE, DAP, Orders).
    """

    model_config = ConfigDict(extra="forbid")

    claim_id: str = Field(..., description="Claim identifier.")
    overall_clinical_summary: str | None = Field(
        None,
        description=(
            "High-level narrative summary after merging all clinical sources."
        ),
    )
    service_line_evidence: list[ServiceLineEvidence] = Field(
        default_factory=list,
        description=(
            "Merged clinical evidence across all sources, per denied service line."
        ),
    )

"""Data models for denial synthesis pipeline."""

from typing import Any

from pydantic import BaseModel, Field, field_validator


class ClaimLevelDenial(BaseModel):
    """High-level denial information at the claim level."""

    primary_denial_category: str | None = Field(
        None,
        description=(
            "High-level reason for denial, e.g. "
            "'coverage', 'medical_necessity', 'authorization', 'billing', "
            "'documentation', 'other'."
        ),
    )
    secondary_denial_categories: list[str] = Field(
        default_factory=list,
        description="Additional contributing categories, if any.",
    )
    payer_denial_codes: list[str] = Field(
        default_factory=list,
        description="Raw payer denial codes at the claim level, e.g. ['CO-50', 'PR-1'].",  # noqa: E501
    )
    payer_denial_text: str | None = Field(
        None,
        description="Raw payer claim-level denial message, if present.",
    )
    summary: str = Field(
        ...,
        description="Short natural-language summary of why the claim was denied overall.",  # noqa: E501
    )
    confidence: float | None = Field(
        None,
        ge=0.0,
        le=1.0,
        description="Model confidence (0–1) in the overall interpretation.",
    )

    @field_validator("secondary_denial_categories", "payer_denial_codes", mode="before")
    @classmethod
    def _normalize_list_fields(cls, v: Any) -> Any:
        """Ensure list-typed fields never crash when the model outputs null or a scalar."""  # noqa: E501
        if v is None:
            return []
        if isinstance(v, list):
            return v
        return [v]


class DeniedServiceLine(BaseModel):
    """Structured information about a denied service line."""

    svc_line_id: str = Field(
        ...,
        description="Stable identifier for the service line (line number, SV1 key, etc.).",  # noqa: E501
    )
    cpt: str | None = Field(
        None,
        description="Primary CPT/HCPCS code for this line, if available.",
    )
    procedure_description: str | None = Field(
        None,
        description="Description of the CPT/HCPCS code, copied from submission data.",
    )
    revenue_code: str | None = Field(
        None,
        description="Revenue code, if present.",
    )
    modifiers: list[str] = Field(
        default_factory=list,
        description="List of modifiers on this line, e.g. ['59', 'GP'].",
    )
    units: float | None = Field(
        None,
        description="Number of units billed for this line.",
    )
    dos_start: str | None = Field(
        None,
        description="Start date of service, ISO 'YYYY-MM-DD' if available.",
    )
    dos_end: str | None = Field(
        None,
        description="End date of service if a range, else same as start.",
    )

    payer_denial_codes: list[str] = Field(
        default_factory=list,
        description="Raw payer denial codes for this line, e.g. ['CO-50'].",
    )
    payer_denial_text: str = Field(
        ...,
        description="Raw payer message for this line; copy verbatim if present.",
    )

    denial_reason_category: str | None = Field(
        None,
        description=(
            "Model-normalized category, e.g. 'coverage', 'medical_necessity', "
            "'authorization', 'billing', 'documentation', 'other'."
        ),
    )
    hypothesized_root_causes: list[str] = Field(
        default_factory=list,
        description="Model hypotheses about what actually caused the denial.",
    )
    support_needed: list[str] = Field(
        default_factory=list,
        description="Concrete items needed to overturn or confirm the denial.",
    )
    can_be_overturned: bool | None = Field(
        None,
        description="True if appeal seems feasible given available information.",
    )
    confidence: float | None = Field(
        None,
        ge=0.0,
        le=1.0,
        description="Model confidence (0–1) in this specific line's interpretation.",
    )

    @field_validator(
        "modifiers",
        "payer_denial_codes",
        "hypothesized_root_causes",
        "support_needed",
        mode="before",
    )
    @classmethod
    def _normalize_list_fields(cls, v: Any) -> Any:
        """Ensure list-typed fields never crash when the model outputs null or a scalar."""  # noqa: E501
        if v is None:
            return []
        if isinstance(v, list):
            return v
        return [v]


class Denial(BaseModel):
    """Structured output of denial synthesis.

    Used by clinical agents and service-line decisioners to understand
    the reasons for claim and service line denials.
    """

    claim_id: str = Field(..., description="Internal claim identifier.")
    claims_info: str = Field(
        "",
        description=(
            "Narrative analysis of the full claim. Discuss each procedure/CPT code "
            "billed with its description, the associated diagnosis codes, amounts "
            "billed/paid/denied, and the denial reason(s)."
        ),
    )
    claim_level: ClaimLevelDenial
    denied_service_lines: list[DeniedServiceLine] = Field(
        default_factory=list,
        description="Only lines that are actually denied or partially denied.",
    )

    @field_validator("denied_service_lines", mode="before")
    @classmethod
    def _normalize_denied_service_lines(cls, v: Any) -> Any:
        """Ensure denied_service_lines is always a list (empty if null)."""
        if v is None:
            return []
        return v

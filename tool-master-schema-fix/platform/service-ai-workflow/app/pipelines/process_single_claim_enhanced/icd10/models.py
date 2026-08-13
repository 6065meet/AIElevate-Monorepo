"""Internal models for deterministic ICD-10 claim-time analysis."""

from __future__ import annotations

from pydantic import BaseModel, Field


class ICD10Finding(BaseModel):
    """One deterministic issue or informational signal for a submitted code."""

    normalized_code: str = Field(..., description="Normalized submitted code.")
    code: str = Field(..., description="Original submitted code.")
    severity: str = Field(..., description="error, warning, or info.")
    issue_type: str = Field(..., description="Stable issue identifier.")
    message: str = Field(..., description="Human-readable finding message.")
    related_codes: list[str] = Field(
        default_factory=list,
        description="Other submitted or referenced codes relevant to this finding.",
    )
    note_text: str | None = Field(
        default=None,
        description="Optional instructional note text backing the finding.",
    )
    note_id: str | None = Field(
        default=None,
        description="Optional backing note identifier.",
    )


class ICD10AnalysisResult(BaseModel):
    """Claim-level deterministic ICD-10 analysis payload."""

    fiscal_year: str = Field(..., description="Resolved ICD-10 fiscal year.")
    submitted_codes: list[str] = Field(
        default_factory=list,
        description="Distinct submitted diagnosis codes as received.",
    )
    normalized_codes: list[str] = Field(
        default_factory=list,
        description="Distinct normalized diagnosis codes.",
    )
    findings: list[ICD10Finding] = Field(
        default_factory=list,
        description="Deterministic findings across submitted diagnosis codes.",
    )
    has_blocking_issue: bool = Field(
        default=False,
        description="Whether at least one structural/blocking issue was found.",
    )
    has_correctable_issue: bool = Field(
        default=False,
        description="Whether a plausible coding fix may exist.",
    )
    summary: str = Field(
        default="No ICD-10 analysis was performed.",
        description="Compact claim-level analysis summary.",
    )

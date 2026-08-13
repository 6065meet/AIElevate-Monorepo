"""Enhanced coverage and policy models for process_single_claim_enhanced."""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class PolicyEntryEnhanced(BaseModel):
    """Policy catalog entry with code lists and optional policy text."""

    model_config = ConfigDict(extra="forbid")

    policy_id: str = Field(...)
    plan_policy_id: str | None = Field(default=None)
    name: str | None = Field(default=None)
    date_effective: str | None = Field(default=None)
    date_expiration: str | None = Field(default=None)
    hcpcs_codes: list[str] = Field(default_factory=list)
    icd10_cm_codes: list[str] = Field(default_factory=list)
    policy_text: str | None = Field(default=None)


class PolicyCatalogEnhanced(BaseModel):
    """Catalog of fetched policies for the current claim context."""

    model_config = ConfigDict(extra="forbid")

    plan_id: str | None = Field(default=None)
    date_of_service: str | None = Field(default=None)
    entries: list[PolicyEntryEnhanced] = Field(default_factory=list)


class CoverageLineEnhanced(BaseModel):
    """Enhanced line-level coverage evaluation result."""

    model_config = ConfigDict(extra="forbid")

    reference_id: str = Field(...)
    procedure_code: str | None = Field(default=None)
    diagnosis_codes: list[str] = Field(default_factory=list)
    selected_policy_id: str | None = Field(default=None)
    selected_policy_name: str | None = Field(default=None)
    policy_selection_rationale: str | None = Field(default=None)
    coverage_outcome: str = Field(...)
    coverage_reason: str = Field(...)
    policy_evidence: list[str] = Field(default_factory=list)
    confidence: float = Field(..., ge=0.0, le=1.0)
    coverage_authority: Literal[
        "medicare",
        "payer_policy",
        "combined",
        "none",
    ] = Field(default="none")
    medicare_policy_result: dict[str, Any] | None = Field(default=None)
    payer_policy_result: dict[str, Any] | None = Field(default=None)

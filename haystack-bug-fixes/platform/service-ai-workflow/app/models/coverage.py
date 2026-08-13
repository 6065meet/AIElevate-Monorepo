"""Models for coverage analysis component."""

from pydantic import BaseModel, ConfigDict, Field


class PayerPolicyMapping(BaseModel):
    """Mapping from payer name to canonical policy."""

    model_config = ConfigDict(extra="ignore")

    policy_name: str | None = Field(
        None,
        description="Canonical policy name from the supported list, or null if no match.",  # noqa
    )
    category: str = Field(
        ...,
        description=(
            "Short label, e.g. 'uhc_medicare_advantage', 'uhc_commercial', "
            "'uhc_medicaid', 'medicare_cms', 'medicare_mac', "
            "'other_medicare_advantage_via_cms', 'commercial_other', "
            "'medicaid_other', or 'no_policy'."
        ),
    )
    reason: str = Field(
        ..., description="Very short explanation of why this mapping was chosen."
    )


class CodeSupport(BaseModel):
    """Details about code support in medical policy."""

    model_config = ConfigDict(extra="forbid")

    cpt_supported: bool = Field(
        ..., description="Whether the CPT/HCPCS code is supported by the policy."
    )
    dx_supported_any: bool = Field(
        ...,
        description="Whether at least one diagnosis code is supported by the policy.",
    )
    matched_dx_codes: list[str] = Field(
        default_factory=list,
        description="Diagnosis codes from the service line that match the policy.",
    )
    policy_icd10_count: int = Field(
        default=0, description="Total number of ICD-10 codes in the policy."
    )
    dx_suggestions: list[str] = Field(
        default_factory=list,
        description="Suggested diagnosis codes from the policy when current ones don't match.",  # noqa
    )


class Coverage(BaseModel):
    """Medical policy coverage analysis for a service line."""

    model_config = ConfigDict(extra="forbid")

    coverage_outcome: str = Field(
        ...,
        description=(
            "Overall coverage determination: meets_medical_policy, "
            "not_covered_by_medical_policy, dx_not_supported_by_policy, or uncertain."
        ),
    )
    coverage_reason: str = Field(
        ..., description="Human-readable explanation of the coverage outcome."
    )
    policy_plan_id: str | None = Field(
        None,
        description="Identifier of the medical policy plan used for this evaluation.",
    )
    confidence: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Confidence level (0-1) of the coverage determination.",
    )
    code_support: CodeSupport = Field(
        ..., description="Details about which codes are supported by the policy."
    )

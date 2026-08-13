"""Pydantic models for coverage component.

This module defines the input and output schemas used by the component.
All models should have clear Field descriptions for documentation.
"""

from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class PolicyCodeSupport(BaseModel):
    cpt_supported: bool
    dx_supported_any: bool
    matched_dx_codes: List[str] = []
    policy_icd10_count: int = 0
    dx_suggestions: List[str] = []


class MedicalPolicyLineResult(BaseModel):
    referenceId: str = Field(None, description="Reference ID of the service line")
    lineNumber: Optional[str] = Field(None, description="Service line number from the 837")
    procedureCode: Optional[str] = Field(None, description="CPT/HCPCS code on this line")
    diagnosisCodes: List[str] = Field(default_factory=list, description="ICD-10 codes on this line")
    coverageOutcome: str = Field(
        ...,
        description=(
            "One of: not_covered_by_medical_policy | meets_medical_policy | "
            "dx_not_supported_by_policy | uncertain"
        ),
    )
    coverageReason: str = Field(..., description="Human-readable explanation of the outcome")
    policyPlanId: Optional[str] = Field(
        None, description="plan_policy_id or similar identifier from the policy bot"
    )
    policyCodeSupport: Optional[PolicyCodeSupport] = None
    confidence: float = Field(..., ge=0.0, le=1.0)


class MedicalPolicyAgentOutput(BaseModel):
    planId: str
    lineResults: List[MedicalPolicyLineResult]


class PayerPolicyMapping(BaseModel):
    model_config = ConfigDict(extra="ignore")

    policy_name: Optional[str] = Field(
        None,
        description="Canonical policy name from the supported list, or null if no match."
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
        ...,
        description="Very short explanation of why this mapping was chosen."
    )
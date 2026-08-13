"""Pydantic models for CoverageEvaluator component.

This module defines the data structures for medical policy evaluation.
"""

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field


# ---------------------------------------------------------------------------
# Policy catalog models — shared with ServiceLineRecommender via working_memory
# ---------------------------------------------------------------------------


class PolicyEntry(BaseModel):
    """One policy fetched from the PolicyBot API, including its full text."""

    model_config = ConfigDict(extra="ignore")

    policy_id: str = Field(
        ...,
        description="UUID used for text lookup (policy text endpoint key)",
    )
    plan_policy_id: str = Field(
        ...,
        description="Short alias (e.g. 'r7108') returned by the API; for display only",
    )
    name: Optional[str] = Field(
        None,
        description="Human-readable policy name from the API",
    )
    date_effective: Optional[str] = Field(
        None,
        description="Policy effective date (ISO date string)",
    )
    date_expiration: Optional[str] = Field(
        None,
        description="Policy expiration date (ISO date string); None if open-ended",
    )
    hcpcs_codes: List[str] = Field(
        default_factory=list,
        description="HCPCS/CPT codes covered by this policy (expanded)",
    )
    icd10_cm_codes: List[str] = Field(
        default_factory=list,
        description="ICD-10-CM diagnosis codes supported by this policy (expanded)",
    )
    policy_text: Optional[str] = Field(
        None,
        description="Full policy text fetched from the text endpoint; None if fetch failed",
    )


class PolicyCatalog(BaseModel):
    """All policies retrieved for a claim run, deduplicated by policy_id."""

    model_config = ConfigDict(extra="forbid")

    plan_id: str = Field(
        ...,
        description="Plan ID used for the policy lookup",
    )
    date_of_service: Optional[str] = Field(
        None,
        description="Claim-level date of service used to scope policy lookup",
    )
    entries: List[PolicyEntry] = Field(
        default_factory=list,
        description="Unique policies collected across all denied CPT codes; deduplicated by policy_id",
    )


class PolicySelectionOutput(BaseModel):
    """Structured LLM output for the policy selection sub-step."""

    model_config = ConfigDict(extra="ignore")

    selected_policy_id: str = Field(
        ...,
        description="UUID of the policy selected as most relevant for evaluating this denial",
    )
    rationale: str = Field(
        ...,
        description="1-2 sentence explanation of why this policy was chosen; preserved in debug bundle",
    )


class PolicyCodeSupport(BaseModel):
    """Details about policy code list support for a service line."""
    
    model_config = ConfigDict(extra="forbid")
    
    cpt_supported: bool = Field(
        ...,
        description="Whether the CPT code is found in the policy's HCPCS code list"
    )
    dx_supported_any: bool = Field(
        ...,
        description="Whether at least one diagnosis code is found in the policy's ICD-10 list"
    )
    matched_dx_codes: List[str] = Field(
        default_factory=list,
        description="List of diagnosis codes that matched the policy ICD-10 list"
    )


class PolicyTextVerification(BaseModel):
    """Result of the policy-text LLM verification step for a single service line."""

    model_config = ConfigDict(extra="forbid")

    policy_text_available: bool = Field(
        ...,
        description=(
            "Whether policy text was available and the LLM verification step ran. "
            "False means the code-list outcome stands unchanged."
        ),
    )
    reasoning: str = Field(
        default="",
        description="LLM reasoning chain summarising the policy text evidence reviewed",
    )
    policy_evidence: List[str] = Field(
        default_factory=list,
        description="Verbatim passage excerpts from the policy that support the determination",
    )
    adjusted_outcome: Optional[str] = Field(
        None,
        description=(
            "When set, overrides the code-list coverageOutcome. "
            "One of: not_covered_by_medical_policy | meets_medical_policy | "
            "dx_not_supported_by_policy | uncertain"
        ),
    )
    adjusted_confidence: Optional[float] = Field(
        None,
        ge=0.0,
        le=1.0,
        description="Revised confidence score when adjusted_outcome is set",
    )


class CoverageVerificationOutput(BaseModel):
    """Structured LLM output from the policy text verification step."""

    model_config = ConfigDict(extra="ignore")

    reasoning: str = Field(
        ...,
        description="Reasoning: what policy passages were reviewed and what they say about coverage",
    )
    policy_evidence: List[str] = Field(
        default_factory=list,
        description="Direct quotes or paraphrases from policy passages supporting the determination",
    )
    supported_by_policy_text: bool = Field(
        ...,
        description="True if the submitted claim appears covered per policy text; False otherwise",
    )
    adjusted_outcome: Optional[str] = Field(
        None,
        description=(
            "Set ONLY when policy text clearly contradicts or refines the code-list pre-screen. "
            "One of: not_covered_by_medical_policy | meets_medical_policy | "
            "dx_not_supported_by_policy | uncertain. Leave null if code-list result stands."
        ),
    )
    adjusted_confidence: Optional[float] = Field(
        None,
        ge=0.0,
        le=1.0,
        description="Confidence in adjusted_outcome (0.0–1.0). Required when adjusted_outcome is set.",
    )


class MedicalPolicyLineResult(BaseModel):
    """Coverage evaluation result for a single service line."""

    model_config = ConfigDict(extra="forbid")
    
    referenceId: str = Field(
        ...,
        description="Reference ID of the service line"
    )
    lineNumber: Optional[str] = Field(
        None,
        description="Service line number from the 837"
    )
    procedureCode: Optional[str] = Field(
        None,
        description="CPT/HCPCS code on this line"
    )
    diagnosisCodes: List[str] = Field(
        default_factory=list,
        description="ICD-10 codes on this line"
    )
    coverageOutcome: str = Field(
        ...,
        description=(
            "One of: not_covered_by_medical_policy | meets_medical_policy | "
            "dx_not_supported_by_policy | uncertain"
        ),
    )
    coverageReason: str = Field(
        ...,
        description="Human-readable explanation of the outcome"
    )
    policyPlanId: Optional[str] = Field(
        None,
        description="plan_policy_id short alias of the selected policy"
    )
    selectedPolicyId: Optional[str] = Field(
        None,
        description="UUID of the PolicyEntry chosen for this line's coverage check",
    )
    selectedPolicyName: Optional[str] = Field(
        None,
        description="Human-readable name of the selected policy",
    )
    policySelectionRationale: Optional[str] = Field(
        None,
        description="Why this policy was selected: LLM rationale or fast-path reason",
    )
    candidatePoliciesCount: int = Field(
        default=0,
        description="Number of catalog entries that listed this CPT code",
    )
    policyCodeSupport: Optional[PolicyCodeSupport] = Field(
        None,
        description="Detailed policy code list support information"
    )
    confidence: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Confidence score for this evaluation (0.0-1.0)"
    )
    policyTextVerification: Optional[PolicyTextVerification] = Field(
        None,
        description=(
            "Result of the policy-text LLM verification step. "
            "None when not yet run; populated after _verify_coverage_llm."
        ),
    )


class MedicalPolicyAgentOutput(BaseModel):
    """Complete medical policy evaluation output for a claim."""
    
    model_config = ConfigDict(extra="forbid")
    
    planId: str = Field(
        ...,
        description="Plan ID used for policy lookup"
    )
    lineResults: List[MedicalPolicyLineResult] = Field(
        ...,
        description="Evaluation results for each denied service line"
    )

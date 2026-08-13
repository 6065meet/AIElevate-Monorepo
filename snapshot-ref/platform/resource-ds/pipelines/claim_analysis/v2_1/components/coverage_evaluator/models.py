"""Pydantic models for CoverageEvaluator component.

This module defines the data structures for medical policy evaluation.
"""

from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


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
    policy_icd10_count: int = Field(
        default=0,
        description="Total number of ICD-10 codes in the policy"
    )
    dx_suggestions: List[str] = Field(
        default_factory=list,
        description="Suggested diagnosis codes from policy (e.g., same 3-char stem)"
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
        description="plan_policy_id or similar identifier from the policy bot"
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

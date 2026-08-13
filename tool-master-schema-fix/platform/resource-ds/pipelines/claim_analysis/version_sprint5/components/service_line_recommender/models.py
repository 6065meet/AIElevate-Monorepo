"""Pydantic models for Service Line Recommender Agent."""

from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class ServiceLineRecommendation(BaseModel):
    """Evidence-grounded output for a denied service-line recommendation."""

    model_config = ConfigDict(extra="ignore")

    referenceId: str = Field(..., description="Denied line referenceId.")

    action_path: Literal["corrected_claim", "appeal_admin", "unclear"] = Field(
        ...,
        description=(
            "Chosen resolution workflow. "
            "corrected_claim = ICD-10 correction or proven CPT transcription error only (the service was already rendered — do NOT switch to a different procedure). "
            "appeal_admin = appeal/administrative/documentation path (frequency limits, benefit max, prior auth, medical necessity). "
            "unclear = insufficient information."
        ),
    )

    denial_root_cause: str = Field(
        ...,
        description=(
            "Single most specific root cause of the denial. "
            "Must be one of: frequency_limit | benefit_maximum | prior_auth_missing | "
            "medical_necessity | coding_error_icd10 | policy_exclusion | timely_filing | unclear. "
            "More granular than action_path — use to distinguish e.g. frequency_limit from medical_necessity "
            "even though both map to appeal_admin."
        ),
    )

    reasoning: str = Field(
        min_length=20,
        description=(
            "Step-by-step chain-of-thought: what tools were called, what policy passages were found, "
            "what clinical evidence was reviewed, and why this action_path was chosen. "
            "ALWAYS populate — never leave empty."
        ),
    )

    policy_evidence: List[str] = Field(
        default_factory=list,
        description=(
            "1–5 direct quotes or tight paraphrases from search_policy_text results that drove "
            "the decision. Include the relevant clause or exclusion verbatim where possible. "
            "Populate whenever policy_text was available — do NOT leave empty if policy was searched."
        ),
    )

    clinical_support_points: List[str] = Field(
        default_factory=list,
        description=(
            "1–5 concrete facts from the clinical context (HOPI, DAP, physical exam, orders) "
            "that support the recommendation. Each entry should name the source and the specific finding. "
            "Example: 'DAP 2024-11-01: HTN (I10) documented as typically controlled, plan to continue current therapy.' "
            "Populate whenever clinical context was provided."
        ),
    )

    recommended_icd10_codes: List[str] = Field(
        default_factory=list,
        description=(
            "Recommended ICD-10 diagnosis codes (uppercase, no dots). "
            "REQUIRED when action_path==corrected_claim — provide corrected DX codes only. "
            "Must be documented in the clinical record AND supported by check_code_coverage. "
            "Empty when action_path==appeal_admin."
        ),
    )

    icd10_rationale: Optional[str] = Field(
        default=None,
        description=(
            "For corrected_claim only: one sentence per recommended ICD-10 code explaining "
            "(a) why it is more accurate than the submitted code and "
            "(b) where in the clinical record it is documented. "
            "None for appeal_admin and unclear."
        ),
    )

    recommended_procedure_code: Optional[str] = Field(
        default=None,
        description=(
            "The service has already been rendered — do NOT change the CPT/HCPCS to a different procedure. "
            "Set only when the original submission contained a clear transcription error (wrong digit/modifier). "
            "Leave None in all other cases, including appeal_admin."
        ),
    )

    appeal_arguments: List[str] = Field(
        default_factory=list,
        description=(
            "If action_path==appeal_admin: list of 3–6 sentences arguing why the claim should be paid. "
            "Must cite at least one specific policy passage (from policy_evidence) AND at least one "
            "clinical finding (from clinical_support_points). Generic statements are not acceptable. "
            "If action_path==corrected_claim: leave empty."
        ),
    )

    appeal_strength: Optional[Literal["strong", "moderate", "weak"]] = Field(
        default=None,
        description=(
            "For appeal_admin only — agent's assessment of the appeal's likelihood of success. "
            "strong = clear policy/clinical support, administrative or frequency denial likely reversible. "
            "moderate = some clinical support but medical necessity is arguable. "
            "weak = denial appears well-founded; appeal unlikely to succeed. "
            "None for corrected_claim and unclear."
        ),
    )

    documentation_needed: List[str] = Field(
        default_factory=list,
        description=(
            "If action_path==appeal_admin: non-empty checklist of concrete documents to include "
            "(e.g., 'Clinical notes from 2024-11-01 visit documenting HTN management', "
            "'Prior authorization reference number', 'Physician attestation of medical necessity'). "
            "Each item should be specific enough to act on. Can be empty for corrected_claim."
        ),
    )

    summary: str = Field(
        ...,
        description=(
            "Final recommended action in 1–3 sentences. If action_path==corrected_claim, must explicitly "
            "state the recommended ICD-10 codes and why. If action_path==appeal_admin, state the appeal "
            "grounds and the single most important supporting evidence."
        ),
    )

    confidence_score: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Confidence that this fix will resolve the denial (0..1).",
    )

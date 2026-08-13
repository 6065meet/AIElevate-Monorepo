"""CoverageEvaluator Haystack component for policy-based coverage evaluation.

This component evaluates denied service lines against payer medical policies,
performs deterministic code list checks, and fetches full policy text for
downstream BM25 retrieval.
"""

import logging
import os
from typing import Any, Dict, List, Optional

import requests
from dotenv import load_dotenv
from haystack import component
from pydantic import ValidationError

from .models import (
    MedicalPolicyAgentOutput,
    MedicalPolicyLineResult,
    PolicyCodeSupport,
)
from .utils import (
    extract_denied_service_lines,
    fetch_policies_from_api,
    fetch_policy_text,
    generate_dx_suggestions,
)

load_dotenv(override=True)

logger = logging.getLogger(__name__)


@component
class CoverageEvaluator:
    """Evaluates service lines against payer medical policies.
    
    This component performs three main tasks:
    1. Fetches relevant policies from PolicyBot API
    2. Runs deterministic checks against policy code lists
    3. Evaluates coverage for each denied service line
    4. Fetches full policy text for downstream BM25 (always enabled)
    
    The component uses the provided plan_id to look up policies and
    does NOT use an LLM for payer→policy mapping.
    """

    def __init__(self, plan_id: Optional[str] = None):
        """Initialize CoverageEvaluator component.
        
        Args:
            plan_id: Plan ID for policy lookup (optional, uses default if not provided)
        """
        # Use provided plan_id or default from constants
        if plan_id is None:
            from constants import PLAN_ID
            plan_id = PLAN_ID
        
        self.plan_id = plan_id
        
        # Load PolicyBot API key
        self.policybot_api_key = os.getenv("POLICYBOT_API_KEY")
        if not self.policybot_api_key:
            raise RuntimeError("POLICYBOT_API_KEY not found in environment")
        
        logger.info(f"CoverageEvaluator initialized with plan_id={plan_id}")

    @component.output_types(
        policy_evaluation=Dict[str, Any],
        policy_text=Optional[str],
        error=Optional[str]
    )
    def run(
        self,
        working_memory: Dict[str, Any],
        denial_analysis: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Evaluate coverage for denied service lines.
        
        Args:
            working_memory: Structured claim data with service_lines
            denial_analysis: Output from DenialAnalyzer component
            
        Returns:
            Dict with:
                - policy_evaluation: MedicalPolicyAgentOutput as dict
                - policy_text: Full policy text (concatenated from all policies)
                - error: None if successful, error message otherwise
        """
        try:
            # Extract denied service lines from working memory
            denied_lines = extract_denied_service_lines(working_memory)
            
            if not denied_lines:
                logger.warning("No denied service lines found in working memory")
                return {
                    "policy_evaluation": {
                        "planId": self.plan_id,
                        "lineResults": []
                    },
                    "policy_text": None,
                    "error": "No denied service lines to evaluate",
                }

            logger.info(f"Evaluating {len(denied_lines)} denied service lines")

            # Process each denied line
            line_results = []
            all_policy_texts = []
            
            for line in denied_lines:
                line_result, policy_text = self._evaluate_line(line)
                line_results.append(line_result)
                
                if policy_text:
                    all_policy_texts.append(policy_text)

            # Build output model
            output = MedicalPolicyAgentOutput(
                planId=self.plan_id,
                lineResults=line_results
            )

            # Concatenate all policy texts
            combined_policy_text = None
            if all_policy_texts:
                # Deduplicate policies (multiple lines may reference same policy)
                unique_texts = list(dict.fromkeys(all_policy_texts))
                combined_policy_text = "\n\n" + "="*80 + "\n\n".join(unique_texts)
                logger.info(f"Fetched {len(unique_texts)} unique policy documents")

            logger.info(f"Coverage evaluation complete for {len(line_results)} lines")

            return {
                "policy_evaluation": output.model_dump(),
                "policy_text": combined_policy_text,
                "error": None,
            }

        except ValidationError as e:
            error_msg = f"CoverageEvaluator validation failed: {str(e)}"
            logger.error(error_msg)
            return {
                "policy_evaluation": {},
                "policy_text": None,
                "error": error_msg,
            }
        except Exception as e:
            error_msg = f"CoverageEvaluator failed: {str(e)}"
            logger.exception(error_msg)
            return {
                "policy_evaluation": {},
                "policy_text": None,
                "error": error_msg,
            }

    def _evaluate_line(
        self,
        line: Dict[str, Any]
    ) -> tuple[MedicalPolicyLineResult, Optional[str]]:
        """Evaluate a single service line against policies.
        
        Args:
            line: Dict with referenceId, lineNumber, procedureCode, diagnosisCodes
            
        Returns:
            Tuple of (MedicalPolicyLineResult, policy_text)
        """
        reference_id = line.get("referenceId", "")
        line_number = line.get("lineNumber")
        cpt_code = (line.get("procedureCode") or "")[:5]
        dx_codes = line.get("diagnosisCodes", []) or []

        # Guard: no CPT code
        if not cpt_code:
            return MedicalPolicyLineResult(
                referenceId=reference_id,
                lineNumber=line_number,
                procedureCode=None,
                diagnosisCodes=dx_codes,
                coverageOutcome="uncertain",
                coverageReason="No procedure code found",
                policyPlanId=None,
                policyCodeSupport=None,
                confidence=0.0,
            ), None

        # Fetch policies for this CPT
        policies = fetch_policies_from_api(
            plan_id=self.plan_id,
            hcpcs_codes=[cpt_code],
            api_key=self.policybot_api_key
        )
        
        if not policies:
            return MedicalPolicyLineResult(
                referenceId=reference_id,
                lineNumber=line_number,
                procedureCode=cpt_code,
                diagnosisCodes=dx_codes,
                coverageOutcome="uncertain",
                coverageReason=f"No policies found for CPT {cpt_code}",
                policyPlanId=None,
                policyCodeSupport=None,
                confidence=0.3,
            ), None

        # Get policy codes from first policy
        policy = policies[0]
        policy_plan_id = policy.get("plan_policy_id") or policy.get("id")
        hcpcs_codes = policy.get("hcpcs_codes") or []
        icd10_codes = policy.get("icd10_cm_codes") or []

        # Check CPT and diagnosis support
        cpt_supported = cpt_code in hcpcs_codes
        matched_dx = [dx for dx in dx_codes if dx in icd10_codes]
        dx_supported = len(matched_dx) > 0

        # Build dx suggestions (same 3-char stem)
        dx_suggestions = []
        if dx_codes and not dx_supported and icd10_codes:
            dx_suggestions = generate_dx_suggestions(dx_codes, icd10_codes)

        policy_support = PolicyCodeSupport(
            cpt_supported=cpt_supported,
            dx_supported_any=dx_supported,
            matched_dx_codes=matched_dx,
            policy_icd10_count=len(icd10_codes),
            dx_suggestions=dx_suggestions,
        )

        # Determine coverage outcome
        if not cpt_supported:
            coverage_outcome = "not_covered_by_medical_policy"
            coverage_reason = (
                f"CPT {cpt_code} not found in policy HCPCS code list "
                f"({len(hcpcs_codes)} codes checked)"
            )
            confidence = 0.9
        elif cpt_supported and dx_supported:
            coverage_outcome = "meets_medical_policy"
            coverage_reason = (
                f"CPT {cpt_code} found in policy; "
                f"{len(matched_dx)} diagnosis code(s) match policy ICD-10 list"
            )
            confidence = 0.9
        elif cpt_supported and not dx_supported:
            coverage_outcome = "dx_not_supported_by_policy"
            coverage_reason = (
                f"CPT {cpt_code} found in policy, but no diagnosis codes match "
                f"the {len(icd10_codes)} ICD-10 codes in policy"
            )
            confidence = 0.8
        else:
            coverage_outcome = "uncertain"
            coverage_reason = "Unable to determine coverage"
            confidence = 0.5

        # Fetch full policy text (Option B: always fetch)
        policy_text = fetch_policy_text(policy_plan_id, self.policybot_api_key)

        return MedicalPolicyLineResult(
            referenceId=reference_id,
            lineNumber=line_number,
            procedureCode=cpt_code,
            diagnosisCodes=dx_codes,
            coverageOutcome=coverage_outcome,
            coverageReason=coverage_reason,
            policyPlanId=policy_plan_id,
            policyCodeSupport=policy_support,
            confidence=confidence,
        ), policy_text

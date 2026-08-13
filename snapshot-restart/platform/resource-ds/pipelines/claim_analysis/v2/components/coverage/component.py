# agents/payer_policy_mapper.py
# agents/medical_policy_agent.py
import sys
from pathlib import Path
"""
# Add parent directory to path
root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root))
print(root)

"""
from typing import Any, Dict, List
import os
import json
import requests
import pandas as pd
from dotenv import load_dotenv
from typing import Any, Dict
from pydantic import ValidationError
from utils.local_llm_client import LLMClientGPT,LLMClientQwen3Azure
from models import (
    MedicalPolicyAgentOutput,
    MedicalPolicyLineResult,
    PayerPolicyMapping,
    PolicyCodeSupport
)
from prompts import ComponentPrompts
from utils import (
    get_cpt_dx_from_service_lines,
    get_policy_codes
)

llm_client = LLMClientQwen3Azure()

SYSTEM = """
You are the Payer→Policy Mapper in a claim-denial pipeline.

INPUT (from user content):
- payer_name (string)
- payer_alias (string or null)

SUPPORTED POLICIES:
- Medicare - WPS Insurance Corporation
- Medicare - CMS
- Medicare - Noridian Healthcare Solutions
- Medicare - National Government Services
- Medicare - Palmetto GBA
- Medicare - Novitas Solutions
- Medicare - CGS Administrators
- Medicare - First Coast Service Options
- UHC Commercial
- UHC Medicare Advantage

TASK:
1) Normalize payer_name and payer_alias (case-insensitive).
2) Choose ONE policy_name from the list above, or null if no match.
3) Set a short category label.
4) Give a very short reason.

HINTS (not exhaustive, use judgment):
- If text has both "AARP" and "Advantage" → UHC Medicare Advantage.
- If text has "UHC" and ("MCR" or "Medicare") and "Advantage" → UHC Medicare Advantage.
- If text has "UHC" and "Dual" (Dual Comp / Dual Complete / D-SNP) → UHC Medicare Advantage.
- If text has "UHC" and "Complete Care" → UHC Medicare Advantage.
- If text is "Medicare Part B" (or very close) → Medicare - CMS.
- If text has "Medicare" and "Advantage" but not "UHC" or "AARP" → Medicare - CMS.
- MAC keywords:
  - "WPS" → Medicare - WPS Insurance Corporation
  - "Noridian" → Medicare - Noridian Healthcare Solutions
  - "National Government" or "NGS" → Medicare - National Government Services
  - "Palmetto" → Medicare - Palmetto GBA
  - "Novitas" → Medicare - Novitas Solutions
  - "CGS" → Medicare - CGS Administrators
  - "First Coast" → Medicare - First Coast Service Options
- UnitedHealthcare but NOT Medicare Advantage:
  - If "Community Plan" or "Comm Mcd" → uhc_medicaid, policy_name = null.
  - Other UHC non-MA plans → UHC Commercial.
- If nothing fits, policy_name = null and category = "no_policy".

Return ONLY JSON that matches the output schema.
Be concise.
"""

pyndatic_json_schema = PayerPolicyMapping.model_json_schema()


def _build_payer_mapper_user_content(name_and_aliasName:str) -> str:
    
    return f"""
Use the instructions in your system prompt.

<payer_input>
{name_and_aliasName}
</payer_input>

Adhere strictly to your output schema and execute your specialized task as well as possible.
"""


def run_payer_policy_mapper_agent(
    name_and_aliasName:str,
    think_budget: int = 128,
) -> PayerPolicyMapping:
    """
    One-shot payer→policy mapping agent.
    """
    user_content = ComponentPrompts.build_payer_mapper_user_content(name_and_aliasName)

    messages=[{"role": "system","content": SYSTEM},
            {"role": "user","content": user_content}
            ]
    
    raw_result = llm_client.chat_completion(messages, response_schema=pyndatic_json_schema)


    if not raw_result:
        raise RuntimeError("Payer→Policy Mapper agent returned empty result")

    if isinstance(raw_result, PayerPolicyMapping):
        return raw_result

    try:
        return PayerPolicyMapping.model_validate(raw_result)
    except ValidationError as e:
        raise RuntimeError(f"Payer→Policy Mapper produced invalid schema: {e}") from e



def find_policies(plan_id: str, hcpcs_codes: list[str]) -> pd.DataFrame:
    """
    Queries the PolicyBot API for policies matching the given HCPCS codes for a specific plan.
    """
    load_dotenv()
    POLICYBOT_API_KEY = os.getenv("POLICYBOT_API_KEY")
    if not POLICYBOT_API_KEY:
        raise RuntimeError("POLICYBOT_API_KEY not found in environment")

    # API endpoints
    url = f"https://api.policybot.app/api/v1/external/policies/queryPolicies?plan_id={plan_id}&skip=0&limit=5000"

    payload = { "hcpcs_codes": hcpcs_codes }
    headers = {
        "accept": "application/json",
        "content-type": "application/json",
        "Api-Key": POLICYBOT_API_KEY
    }

    response = requests.post(url, json=payload, headers=headers)
    response.raise_for_status()  # Raise an exception for bad status codes

    policies = response.json().get("data", [])
    return policies


# ---------- Core evaluation logic (your notebook logic, wrapped) ----------

def _evaluate_medical_policy_for_claim_sync(
    wm: Dict[str, Any],
    plan_id: str,
) -> MedicalPolicyAgentOutput:
    results: List[MedicalPolicyLineResult] = []

    # 1) Extract denied lines (CPT + DX) from working memory
    denied_lines = get_cpt_dx_from_service_lines(wm)

    for line in denied_lines:
        line_number = line.get("lineNumber")
        cpt_code = line.get("procedureCode")[:5]
        dx_codes = line.get("diagnosisCodes", []) or []

        # Basic guard: if no CPT, we can't do anything meaningful
        if not cpt_code:
            results.append(
                MedicalPolicyLineResult(
                    lineNumber=line_number,
                    procedureCode=cpt_code,
                    diagnosisCodes=dx_codes,
                    coverageOutcome="uncertain",
                    coverageReason=(
                        "No procedure code present on service line; unable to evaluate "
                        "against medical policy."
                    ),
                    policyPlanId=None,
                    confidence=0.2,
                )
            )
            continue

        # 2) Fetch policies for this plan + CPT
        policies = find_policies(plan_id, [cpt_code])
        # print(policies)
        if not policies:
            # No policies found for this plan/CPT combo
            results.append(
                MedicalPolicyLineResult(
                    lineNumber=line_number,
                    procedureCode=cpt_code,
                    diagnosisCodes=dx_codes,
                    coverageOutcome="uncertain",
                    coverageReason=(
                        f"No MEDICAL_POLICY entries were found for plan_id={plan_id} "
                        f"and CPT={cpt_code}. Cannot determine coverage from medical policy."
                    ),
                    policyPlanId=None,
                    confidence=0.4,
                )
            )
            continue

        # 3) Collapse codes across the returned policies
        policy_codes = get_policy_codes(policies) or {}
        hcpcs_codes = policy_codes.get("hcpcs_codes") or []
        icd10_codes = policy_codes.get("icd10_cm_codes") or []
        # print(policies[0]['type'])
        # print(policy_codes)
        # print(cpt_code)
        # print(dx_codes)

        # --- NEW: PolicyCodeSupport payload (small + useful) ---
        cpt_supported = cpt_code in hcpcs_codes
        matched_dx = [dx for dx in dx_codes if dx in icd10_codes]
        dx_supported = len(matched_dx) > 0

        # small dx suggestions when dx is NOT supported:
        # heuristic: suggest codes with same 3-char stem (e.g., I25.*)
        dx_suggestions: List[str] = []
        if dx_codes and not dx_supported and icd10_codes:
            stem = str(dx_codes[0])[:1]  # e.g. "I25"
            #print(stem)
            #dx_suggestions = [dx for dx in icd10_codes if str(dx).startswith(stem)][:100]
            dx_suggestions = icd10_codes[:1000]  # Simplified for now
        policy_support = PolicyCodeSupport(
            cpt_supported=cpt_supported,
            dx_supported_any=dx_supported,
            matched_dx_codes=matched_dx,
            policy_icd10_count=len(icd10_codes),
            dx_suggestions=dx_suggestions,
        )

        # 4) Simple R&D coverage logic
        cpt_supported = cpt_code in hcpcs_codes
        dx_supported = any(dx in icd10_codes for dx in dx_codes) if dx_codes else False

        # If multiple policies, pick one plan_policy_id just for reference (R&D default: first)
        first_policy = policies[0]
        policy_plan_id = first_policy.get("plan_policy_id") or first_policy.get("id")

        # 5) Derive outcome + reason + confidence
        if not cpt_supported:
            coverage_outcome = "not_covered_by_medical_policy"
            coverage_reason = (
                f"CPT {cpt_code} is not present in the medical policy HCPCS/CPT list "
                f"for plan policy {policy_plan_id}."
            )
            confidence = 0.95

        elif cpt_supported and dx_supported:
            coverage_outcome = "meets_medical_policy"
            coverage_reason = (
                f"CPT {cpt_code} and at least one diagnosis code from {dx_codes} are present in "
                f"the medical policy code lists for plan policy {policy_plan_id}."
            )
            confidence = 0.9

        elif cpt_supported and not dx_supported:
            coverage_outcome = "dx_not_supported_by_policy"
            coverage_reason = (
                f"CPT {cpt_code} is present in the medical policy for plan policy {policy_plan_id}, "
                f"but none of the diagnosis codes {dx_codes} are present in its ICD-10 list."
            )
            confidence = 0.6

        else:
            coverage_outcome = "uncertain"
            coverage_reason = (
                f"Unable to clearly match CPT {cpt_code} and diagnoses {dx_codes} to the medical "
                f"policy code lists for plan policy {policy_plan_id}."
            )
            confidence = 0.4

        results.append(
            MedicalPolicyLineResult(
                referenceId=line.get('referenceId'),
                lineNumber=line_number,
                procedureCode=cpt_code,
                diagnosisCodes=dx_codes,
                coverageOutcome=coverage_outcome,
                coverageReason=coverage_reason,
                policyPlanId=policy_plan_id,
                policyCodeSupport=policy_support,   # ✅ NEW
                confidence=confidence,
            )
        )

    return MedicalPolicyAgentOutput(planId=plan_id, lineResults=results)


# ---------- Public agent entrypoint ----------

def run_medical_policy_agent(
    wm: Dict[str, Any],
    plan_id: str,
) -> Dict[str, Any]:
    """
    Async-friendly wrapper so you can call this like other agents in the orchestrator.

    Returns a plain dict (JSON-serializable) for easy logging and passing to next agents.
    """
    output_model = _evaluate_medical_policy_for_claim_sync(wm, plan_id)
    return output_model.model_dump()

if __name__ == "__main__":
    import asyncio

    async def main():
        payer_name= "Medicare"
        payer_alias = "CMS"
        name_and_aliasName = f"{payer_name} {payer_alias}"
        result = await run_payer_policy_mapper_agent(name_and_aliasName)
        print(result)
    asyncio.run(main())
    
    
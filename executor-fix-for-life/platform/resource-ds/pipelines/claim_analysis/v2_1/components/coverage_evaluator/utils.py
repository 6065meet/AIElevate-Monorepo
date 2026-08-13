"""Utility functions for CoverageEvaluator component."""

import logging
from typing import Any, Dict, List

import requests

logger = logging.getLogger(__name__)


def extract_denied_service_lines(working_memory: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Extract denied service lines from working memory.
    
    Args:
        working_memory: Structured claim data
        
    Returns:
        List of dicts with referenceId, lineNumber, procedureCode, diagnosisCodes
    """
    lines_codes = []

    for line in working_memory.get("service_lines", []):
        if line.get("remittance", {}).get("status") == "denial":
            submission = line.get("submission", {})
            lines_codes.append({
                "referenceId": submission.get("referenceId"),
                "lineNumber": submission.get("lineNumber"),
                "procedureCode": submission.get("procedureCode"),
                "diagnosisCodes": [
                    d["code"] for d in submission.get("diagnosisCodes", [])
                ],
            })

    return lines_codes


def fetch_policies_from_api(
    plan_id: str,
    hcpcs_codes: List[str],
    api_key: str
) -> List[Dict[str, Any]]:
    """Query PolicyBot API for policies matching HCPCS codes.
    
    Args:
        plan_id: Plan ID for policy lookup
        hcpcs_codes: List of CPT/HCPCS codes
        api_key: PolicyBot API key
        
    Returns:
        List of policy objects
    """
    url = (
        f"https://api.policybot.app/api/v1/external/policies/queryPolicies"
        f"?plan_id={plan_id}&skip=0&limit=5000"
    )
    
    payload = {"hcpcs_codes": hcpcs_codes}
    headers = {
        "accept": "application/json",
        "content-type": "application/json",
        "Api-Key": api_key,
    }

    response = requests.post(url, json=payload, headers=headers, timeout=30)
    response.raise_for_status()
    return response.json().get("data", [])


def fetch_policy_text(policy_id: str, api_key: str) -> str | None:
    """Fetch full policy text by ID.
    
    Args:
        policy_id: Policy ID to fetch
        api_key: PolicyBot API key
        
    Returns:
        Policy text or None if fetch failed
    """
    if not policy_id:
        logger.warning("fetch_policy_text called with empty policy_id")
        return None

    url = "https://api.policybot.app/api/v1/external/policies/getPoliciesByIds"
    
    payload = {"policy_ids": [policy_id]}
    headers = {
        "accept": "application/json",
        "content-type": "application/json",
        "Api-Key": api_key,
    }

    try:
        logger.debug(f"Fetching policy text for policy_id: {policy_id}")
        response = requests.post(url, json=payload, headers=headers, timeout=30)
        response.raise_for_status()
        
        results = response.json().get("results", [])
        if results and results[0].get("status") == 200:
            policy = results[0].get("policy", {})
            
            # Combine policy text fields
            text_parts = []
            
            if policy.get("name"):
                text_parts.append(f"# {policy['name']}\n")
            
            if policy.get("description"):
                text_parts.append(policy["description"])
            
            if policy.get("policy_text"):
                text_parts.append(policy["policy_text"])
            
            if policy.get("coverage_criteria"):
                text_parts.append(f"\n## Coverage Criteria\n{policy['coverage_criteria']}")
            
            return "\n\n".join(text_parts) if text_parts else None
        
        logger.warning(f"Policy {policy_id} fetch returned status {results[0].get('status') if results else 'no results'}")
        return None
    
    except requests.exceptions.HTTPError as e:
        # Log warning but don't crash - policy text fetch is optional
        logger.warning(f"Policy text fetch HTTP error for {policy_id}: {e.response.status_code}")
        return None
    except Exception as e:
        # Log warning but don't crash
        logger.warning(f"Policy text fetch failed for {policy_id}: {e}")
        return None


def generate_dx_suggestions(
    dx_codes: List[str],
    policy_icd10_codes: List[str]
) -> List[str]:
    """Generate diagnosis code suggestions based on 3-char stem matching.
    
    Args:
        dx_codes: Original diagnosis codes
        policy_icd10_codes: ICD-10 codes from policy
        
    Returns:
        List of suggested codes (max 5)
    """
    suggestions = []
    
    for dx in dx_codes:
        stem = dx[:3] if len(dx) >= 3 else dx
        matches = [
            icd for icd in policy_icd10_codes
            if icd.startswith(stem) and icd not in dx_codes
        ][:3]
        suggestions.extend(matches)
    
    return list(set(suggestions))[:5]

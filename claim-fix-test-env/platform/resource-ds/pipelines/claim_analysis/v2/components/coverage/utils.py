"""Utilities for [component name]."""

from typing import Dict, List, Any


def get_cpt_dx_from_service_lines(wm: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    Extract CPT and DX codes for denied service lines from working memory.

    Returns a list like:
    [
        {
            "lineNumber": "01",
            "procedureCode": "93880",
            "diagnosisCodes": ["I73.9"]
        },
        ...
    ]
    """
    lines_codes: List[Dict[str, Any]] = []

    for line in wm.get("service_lines", []):
        if line.get("remittance", {}).get("status") == "denial":
            submission = line.get("submission", {})
            a_line_codes = {
                'referenceId': submission.get('referenceId'),
                "lineNumber": submission.get("lineNumber"),
                "procedureCode": submission.get("procedureCode"),
                "diagnosisCodes": [d["code"] for d in submission.get("diagnosisCodes", [])],
            }
            lines_codes.append(a_line_codes)

    return lines_codes


def get_policy_codes(policies: List[Dict[str, Any]]) -> Dict[str, List[str]]:
    """
    Given a list of policy objects from the policy bot, return the first MEDICAL_POLICY
    code lists (hcpcs + icd10). This matches what you're already doing.
    """
    for p in policies:
        # if p.get("type") == "MEDICAL_POLICY":
        return {
                "hcpcs_codes": p.get("hcpcs_codes") or [],
                "icd10_cm_codes": p.get("icd10_cm_codes") or [],
            }
    # Fallback if no MEDICAL_POLICY found
    return {"hcpcs_codes": [], "icd10_cm_codes": []}
"""Utility functions for CoverageEvaluator component."""

import logging
import os
from typing import Any, Dict, List, Optional

import requests

logger = logging.getLogger(__name__)


def extract_denied_lines_from_analysis(
    working_memory: Dict[str, Any],
    denial_analysis: Dict[str, Any],
) -> List[Dict[str, Any]]:
    """Extract denied service line details from working memory using denial_analysis."""
    denied_ref_ids = {
        line.get("referenceId")
        for line in denial_analysis.get("denied_service_lines", [])
        if line.get("referenceId")
    }
    if not denied_ref_ids:
        return []

    lines_codes = []
    for line in working_memory.get("service_lines", []):
        submission = line.get("submission", {})
        ref_id = submission.get("referenceId")
        if ref_id in denied_ref_ids:
            lines_codes.append(
                {
                    "referenceId": ref_id,
                    "lineNumber": submission.get("lineNumber"),
                    "procedureCode": submission.get("procedureCode"),
                    "diagnosisCodes": [
                        d["code"] for d in submission.get("diagnosisCodes", [])
                    ],
                }
            )
    return lines_codes


def fetch_policies_from_api(
    plan_id: str, hcpcs_codes: List[str], api_key: str
) -> List[Dict[str, Any]]:
    """Query PolicyBot API for policies matching HCPCS codes."""
    url = (
        f"https://api.policybot.app/api/v1/external/policies/queryPolicies"
        f"?plan_id={plan_id}&skip=0&limit=5000"
    )
    response = requests.post(
        url,
        json={"hcpcs_codes": hcpcs_codes},
        headers={
            "accept": "application/json",
            "content-type": "application/json",
            "Api-Key": api_key,
        },
        timeout=30,
    )
    response.raise_for_status()
    return response.json().get("data", [])


def fetch_policy_text(policy_id: str, api_key: str) -> Optional[str]:
    """Fetch full policy text from the text endpoint (POLICYBOT_GET_POLICY_TEXT_URL env var)."""
    if not policy_id:
        logger.warning("fetch_policy_text called with empty policy_id")
        return None

    url_template = os.getenv("POLICYBOT_GET_POLICY_TEXT_URL")
    if not url_template:
        logger.warning(
            "POLICYBOT_GET_POLICY_TEXT_URL not set — cannot fetch policy text"
        )
        return None

    url = f"{url_template}{policy_id}"
    headers = {"accept": "application/json", "Api-Key": api_key}
    try:
        logger.debug(f"Fetching policy text: GET {url}")
        response = requests.get(url, headers=headers, timeout=30)
        response.raise_for_status()
        text = response.json().get("text")
        if text:
            logger.debug(f"Policy text fetched: {len(text)} chars for {policy_id}")
        else:
            logger.warning(
                f"Policy text endpoint returned no 'text' field for {policy_id}"
            )
        return text
    except requests.exceptions.HTTPError as e:
        logger.warning(
            f"Policy text fetch HTTP error for {policy_id}: {e.response.status_code}"
        )
        return None
    except Exception as e:
        logger.warning(f"Policy text fetch failed for {policy_id}: {e}")
        return None

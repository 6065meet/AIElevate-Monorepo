"""Utility classes and functions for Policy Ingestion Component.

Includes:
- Plan classification logic
- PolicyBot API client
- Policy scoring and selection logic
"""

import os
import logging
import re
import math
from collections import Counter
import requests
import pandas as pd
from typing import List, Dict, Any, Tuple, Optional

# --- Search & NLP Helpers ---

def tokenize(text: str) -> List[str]:
    """Simple tokenizer."""
    if not text: return []
    return re.findall(r'\b\w+\b', text.lower())

def compute_tf(text: str) -> Dict[str, float]:
    """Compute Term Frequency."""
    tokens = tokenize(text)
    if not tokens: return {}
    count = Counter(tokens)
    total = len(tokens)
    return {k: v / total for k, v in count.items()}

def compute_idf(corpus_docs: List[str]) -> Dict[str, float]:
    """Compute Inverse Document Frequency."""
    N = len(corpus_docs)
    idf = {}
    all_tokens = set()
    for doc in corpus_docs:
        all_tokens.update(tokenize(doc))
    
    for t in all_tokens:
        df = sum(1 for doc in corpus_docs if t in tokenize(doc))
        idf[t] = math.log(N / (df + 1)) # +1 smoothing
    return idf

def cosine_similarity(vec1: Dict[str, float], vec2: Dict[str, float]) -> float:
    """Compute Cosine Similarity between two TF-IDF vectors."""
    intersection = set(vec1.keys()) & set(vec2.keys())
    numerator = sum(vec1[x] * vec2[x] for x in intersection)
    
    sum1 = sum(v**2 for v in vec1.values())
    sum2 = sum(v**2 for v in vec2.values())
    denominator = math.sqrt(sum1) * math.sqrt(sum2)
    
    if not denominator: return 0.0
    return numerator / denominator


# --- Plan Classification ---

def classify_plan(nextgen_name: str) -> Tuple[str, str]:
    """
    Deterministic classification rules with explicit logging.
    Returns (matched_policybot_plan_name, rule_triggered)
    """
    name = str(nextgen_name).lower()

    # UHC logic
    if "uhc" in name or "united" in name:
        if "medicare" in name or "advantage" in name:
            return "UHC Medicare Advantage", "Matched rule: ('uhc' or 'united') + ('medicare' or 'advantage')"
        else:
            return "UHC Commercial", "Matched rule: ('uhc' or 'united') without 'medicare'"

    # Medicare MAC administrators
    if "wps" in name or "wisconsin" in name:
        return "Medicare - WPS Insurance Corporation", "Matched rule: contains 'wps' or 'wisconsin'"
    if "noridian" in name:
        return "Medicare - Noridian Healthcare Solutions", "Matched rule: contains 'noridian'"
    if "national government" in name:
        return "Medicare - National Government Services", "Matched rule: contains 'ngs' or 'national government'"
    if "palmetto" in name:
        return "Medicare - Palmetto GBA", "Matched rule: contains 'palmetto'"
    if "novitas" in name:
        return "Medicare - Novitas Solutions", "Matched rule: contains 'novitas'"
    if "cgs" in name:
        return "Medicare - CGS Administrators", "Matched rule: contains 'cgs'"
    if "first coast" in name:
        return "Medicare - First Coast Service Options", "Matched rule: contains 'first coast'"

    # Generic Medicare fallback
    if "medicare" in name or "cms" in name:
        return "Medicare - CMS", "Matched rule: contains 'medicare' or 'cms' (default fallback)"

    return "UNMAPPED", "No rule matched"


# --- API Client ---

class PolicyBotInput:
    """
    Handles interactions with the PolicyBot API to fetch Payers, Plans, and Policies.
    """
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("POLICYBOT_API_KEY")
        if not self.api_key:
            logging.warning("PolicyBotInput: No API Key provided. API calls will fail.")
        
        self.base_url = os.getenv("POLICYBOT_BASE_URL")
        self.headers = {
            "accept": "application/json",
            "content-type": "application/json",
            "Api-Key": self.api_key
        }

    def fetch_plans(self, limit: int = 500) -> List[Dict[str, Any]]:
        """Fetches available plans."""
        url = f"{self.base_url}/plans/queryPlans?skip=0&limit={limit}"
        try:
            logging.info(f"Fetching plans from {url}")
            resp = requests.get(url, headers=self.headers)
            resp.raise_for_status()
            return resp.json().get("data", [])
        except Exception as e:
            logging.error(f"Error fetching plans: {e}")
            return []

    def fetch_payers(self, limit: int = 500) -> List[Dict[str, Any]]:
        """Fetches available payers."""
        # Use ENV var if available, else construct standard URL
        base_url = os.getenv("POLICYBOT_PAYERS_URL")
        if not base_url:
            url = f"{self.base_url}/payers/queryPayers?skip=0&limit={limit}"
        else:
             # If env var provided, assume it might need params if not present
             if "?" in base_url:
                 url = base_url
             else:
                 url = f"{base_url}?skip=0&limit={limit}"

        try:
            logging.info(f"Fetching payers from {url}")
            resp = requests.get(url, headers=self.headers)
            resp.raise_for_status()
            return resp.json().get("data", [])
        except Exception as e:
            logging.error(f"Error fetching payers: {e}")
            return []

    def fetch_policies_for_cpt(self, plan_id: str, cpt_code: str) -> List[Dict[str, Any]]:
        """
        Finds policies for a given Plan ID and CPT code.
        """
        url = f"{self.base_url}/policies/queryPolicies?plan_id={plan_id}&skip=0&limit=50"
        payload = {"hcpcs_codes": [cpt_code]}
        
        try:
            # logging.debug(f"Fetching policies for Plan {plan_id}, CPT {cpt_code}")
            resp = requests.post(url, json=payload, headers=self.headers)
            resp.raise_for_status()
            return resp.json().get("data", [])
        except Exception as e:
            logging.error(f"Error fetching policies for Plan {plan_id}, CPT {cpt_code}: {e}")
            return []

    def fetch_policy_text(self, policy_id: str) -> Optional[str]:
        """Fetches full text for a policy."""
        url = f"{self.base_url}/policies/getPolicyText?policy_id={policy_id}"
        try:
            resp = requests.get(url, headers=self.headers)
            # Some endpoints might return 404 if text isn't processed yet
            if resp.status_code == 404:
                return None
            resp.raise_for_status()
            return resp.json().get("text", "")
        except Exception as e:
            logging.error(f"Error fetching text for Policy {policy_id}: {e}")
            return None


# --- Scoring Service ---

class PolicyPickerService:
    """
    Service to score and select the most relevant policy for a given claim context.
    """

    @staticmethod
    def _normalize_str(x: Any) -> str:
        return str(x).strip() if x is not None else ""

    @staticmethod
    def _get_policy_id(policy: Dict[str, Any]) -> str:
        for key in ("policy_id", "id", "_id"):
            if key in policy and policy[key]:
                return PolicyPickerService._normalize_str(policy[key])
        return ""

    @staticmethod
    def _policy_title(policy: Dict[str, Any]) -> Optional[str]:
        for key in ("title", "name", "policy_title"):
            if key in policy and policy[key]:
                return PolicyPickerService._normalize_str(policy[key])
        return None
    
    @staticmethod
    def _policy_type(policy: Dict[str, Any]) -> str:
        t = policy.get("policy_type") or policy.get("type") or policy.get("category") or ""
        return PolicyPickerService._normalize_str(t).upper()

    @staticmethod
    def _policy_scope(policy: Dict[str, Any]) -> str:
        s = policy.get("scope") or policy.get("policy_scope") or ""
        return PolicyPickerService._normalize_str(s).upper()

    @staticmethod
    def _policy_has_exact_cpt(policy: Dict[str, Any], cpt_code: str) -> bool:
        cpt_list = policy.get("hcpcs_codes") or policy.get("cpt_list") or policy.get("cptCodes") or policy.get("cpt_codes") or []
        if isinstance(cpt_list, str):
            cpt_list = [cpt_list]
        cpt_list = [PolicyPickerService._normalize_str(x) for x in cpt_list]
        return PolicyPickerService._normalize_str(cpt_code) in cpt_list

    @staticmethod
    def _policy_has_cpt_range(policy: Dict[str, Any], cpt_code: str) -> bool:
        ranges = policy.get("hcpcs_codes_unexpanded") or policy.get("cpt_ranges") or policy.get("cptRanges") or []
        code = PolicyPickerService._normalize_str(cpt_code)
        if not ranges or not code:
            return False
        for r in ranges:
            if not isinstance(r, str):
                continue
            if '-' in r:
                parts = r.split('-', 1)
                if len(parts) == 2:
                    lo, hi = parts
                    if lo and hi and PolicyPickerService._normalize_str(lo) <= code <= PolicyPickerService._normalize_str(hi):
                        return True
        return False

    @classmethod
    def score_policies(cls, candidate_policies: List[Dict[str, Any]], context: Dict[str, Any]) -> List[Dict[str, Any]]:
        """
        Scores a list of candidate policies based on the context.
        context must contain: 'cpt_code', 'place_of_service', 'claim_type', 'denial_category'
        """
        scored = []
        for p in candidate_policies:
            if not isinstance(p, dict):
                continue
            pid = cls._get_policy_id(p)
            if not pid:
                continue
            
            score, reasons = cls._score_one_policy(p, context)
            
            # Minimum Viability Threshold
            # We discard policies that are just "Active" (+5) or "General" (+2) without strong signal.
            if score < 20:
                continue

            scored.append({
                "policy_id": pid,
                "score": score,
                "reasons": reasons,
                "title": cls._policy_title(p),
                "policy_object": p
            })
        
        # Sort by score descending
        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored

    @classmethod
    def _score_one_policy(cls, policy: Dict[str, Any], claim_sig: Dict[str, Any]) -> Tuple[int, List[str]]:
        """
        Deterministic scoring logic.
        """
        score = 0
        reasons: List[str] = []
        
        cpt_code = claim_sig.get("cpt_code", "")

        # --- CPT matching (High Priority)
        if cls._policy_has_exact_cpt(policy, cpt_code):
            score += 50
            reasons.append("exact_cpt_match")
        elif cls._policy_has_cpt_range(policy, cpt_code):
            score += 30
            reasons.append("cpt_range_match")

        # --- Active policy check (Service Date Priority)
        service_date_str = claim_sig.get("service_date")
        policy_eff_str = policy.get("date_effective") or policy.get("effective_date")
        policy_exp_str = policy.get("date_expiration") or policy.get("expiration_date") or policy.get("date_term")

        effective_date = pd.to_datetime(policy_eff_str) if policy_eff_str else None
        termination_date = pd.to_datetime(policy_exp_str) if policy_exp_str else None

        if service_date_str:
            # Strict Service Date Matching
            try:
                s_date = pd.to_datetime(service_date_str)
                is_valid = True
                
                if effective_date and s_date < effective_date:
                    is_valid = False
                if termination_date and s_date > termination_date:
                    is_valid = False
                
                if is_valid:
                    score += 20
                    reasons.append("service_date_match")
                else:
                    score -= 50
                    reasons.append("service_date_mismatch")
            except Exception:
                pass # Fallback or ignore if date parsing fails
        
        elif policy.get("is_active"):
            # Fallback to general "Active Now" check if no service date provided
            current_date = pd.to_datetime('today')
            if effective_date and current_date >= effective_date and (not termination_date or current_date <= termination_date):
                score += 5
                reasons.append("active_policy_bonus")

        # --- POS match
        allowed_pos = policy.get("allowed_pos") or policy.get("pos") or policy.get("place_of_service") or []
        if isinstance(allowed_pos, str):
            allowed_pos = [allowed_pos]
        allowed_pos_norm = {cls._normalize_str(x) for x in allowed_pos if x is not None}
        
        claim_pos = claim_sig.get("place_of_service")
        if claim_pos and allowed_pos_norm:
            if claim_pos in allowed_pos_norm:
                score += 12
                reasons.append("pos_match")
            else:
                score -= 10
                reasons.append("pos_mismatch")

        # --- Claim type
        allowed_claim_types = policy.get("allowed_claim_types") or policy.get("claim_types") or []
        if isinstance(allowed_claim_types, str):
            allowed_claim_types = [allowed_claim_types]
        allowed_claim_types_norm = {cls._normalize_str(x).upper() for x in allowed_claim_types if x is not None}
        
        claim_type = claim_sig.get("claim_type")
        if claim_type and allowed_claim_types_norm:
            if claim_type.upper() in allowed_claim_types_norm:
                score += 8
                reasons.append("claim_type_match")
            else:
                score -= 6
                reasons.append("claim_type_mismatch")

        # --- Specificity
        scope = cls._policy_scope(policy)
        if scope in ("SPECIFIC_PROCEDURE", "SPECIFIC", "PROCEDURE_SPECIFIC"):
            score += 10
            reasons.append("specific_policy_bonus")
        elif scope in ("GENERAL_MANUAL_CHAPTER", "GENERAL", "MANUAL"):
            score += 2
            reasons.append("general_policy_small_bonus")

        # --- Billing vs Coverage
        denial_cat = claim_sig.get("denial_category")
        ptype = cls._policy_type(policy)

        if denial_cat:
            if denial_cat == "BILLING":
                if ptype in ("PROVIDER_MANUAL", "PAYMENT_POLICY", "BILLING", "CLAIMS_PROCESSING", "CODING"):
                    score += 12
                    reasons.append("billing_policy_bonus_for_billing_denial")
                elif ptype in ("MEDICAL_POLICY", "COVERAGE", "MEDICAL_NECESSITY"):
                    score -= 4
                    reasons.append("coverage_policy_penalty_for_billing_denial")
            elif denial_cat == "COVERAGE":
                if ptype in ("MEDICAL_POLICY", "COVERAGE", "MEDICAL_NECESSITY"):
                    score += 12
                    reasons.append("coverage_policy_bonus_for_coverage_denial")

        return score, reasons

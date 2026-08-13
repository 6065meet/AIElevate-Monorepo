# CoverageEvaluator Component

## Overview
CoverageEvaluator is a Haystack component that evaluates denied service lines against payer medical policies using the PolicyBot API. It runs in three phases: (1) fetches all matching policies into a `PolicyCatalog`, (2) uses an LLM sub-step to select the most relevant policy when multiple candidates exist, (3) performs a deterministic code-list coverage check, and (4) uses a tool-enabled LLM verification step to confirm or override the code-list outcome using the selected policy's full text.

## Purpose
This component:
1. Builds a `PolicyCatalog` by fetching all policies matching the denied CPT codes from PolicyBot API (deduplicated by policy UUID; policy texts fetched in parallel)
2. Selects the best-matching policy per denied line — fast-path when 0 or 1 candidate, LLM call when more than 1 candidate
3. Runs deterministic HCPCS + ICD-10 code-list check against the selected policy
4. Verifies the code-list outcome against the policy's full text via a tool-enabled LLM step (`search_policy_text` + `check_code_coverage`); may override Phase 3 outcome via `adjusted_outcome`

## Inputs
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `working_memory` | Dict[str, Any] | Yes | Structured claim data with service_lines |
| `denial_analysis` | Dict[str, Any] | Yes | Output from DenialAnalyzer component |

## Outputs
| Field | Type | Description |
|-------|------|-------------|
| `policy_evaluation` | `Dict[str, Any]` | `MedicalPolicyAgentOutput` with per-line evaluations |
| `policy_catalog` | `Dict[str, Any]` | `PolicyCatalog` dict — all policies fetched for this run; passed to `ServiceLineRecommender` |
| `policy_text` | `Optional[str]` | Concatenated full policy texts (deduplicated, `"\n\n" + "="*80 + "\n\n"` separator) |
| `error` | `Optional[str]` | Error message if evaluation failed; `None` on success |

## Configuration
**Required:**
- `plan_id`: Plan ID for PolicyBot policy lookup (constructor parameter; defaults to `constants.PLAN_ID` when `None`)
- `POLICYBOT_API_KEY`: PolicyBot API key (used for both policy query and text fetch)
- `POLICYBOT_GET_POLICY_TEXT_URL`: Base URL for the policy text GET endpoint; `policy_id` is appended. Example: `https://api.policybot.app/api/v1/external/policies/getPolicyText?policy_id=`
- `QWEN3_API_KEY`: LLM API key (required for policy selection and text verification sub-steps)
- `QWEN3_BASE_URL`: LLM endpoint URL

## Usage
```python
from dotenv import load_dotenv
from components.coverage_evaluator.component import CoverageEvaluator

load_dotenv(override=True)

# Initialize component (plan_id falls back to constants.PLAN_ID when omitted)
evaluator = CoverageEvaluator(plan_id="plan_12345")

# Run evaluation
result = evaluator.run(
    working_memory=working_memory_dict,
    denial_analysis=denial_analysis_dict
)

# Access results
policy_eval = result["policy_evaluation"]   # Line-level evaluations
policy_catalog = result["policy_catalog"]   # All fetched policies (for ServiceLineRecommender)
policy_text = result["policy_text"]         # Full concatenated policy text (for BM25)
error = result["error"]                     # None if successful
```

## Output Structure
```python
{
    "policy_evaluation": {
        "planId": "plan_12345",
        "lineResults": [
            {
                "referenceId": "ref_001",
                "lineNumber": "1",
                "procedureCode": "99213",
                "diagnosisCodes": ["M79.3", "R51"],
                "coverageOutcome": "meets_medical_policy",
                "coverageReason": "CPT 99213 found in policy 'Evaluation and Management'; 2 of 2 diagnosis code(s) match policy ICD-10 list",
                "policyPlanId": "r7108",
                "selectedPolicyId": "uuid-...",
                "selectedPolicyName": "Evaluation and Management Services",
                "policySelectionRationale": "Single candidate — no LLM call needed",
                "candidatePoliciesCount": 1,
                "policyCodeSupport": {
                    "cpt_supported": True,
                    "dx_supported_any": True,
                    "matched_dx_codes": ["M79.3", "R51"]
                },
                "confidence": 0.9,
                "policyTextVerification": {
                    "policy_text_available": True,
                    "reasoning": "search_policy_text returned coverage criteria confirming E&M services are covered...",
                    "policy_evidence": ["Policy sec 3.1: 'Office visits (99213) are covered...'"],
                    "adjusted_outcome": None,
                    "adjusted_confidence": None
                }
            }
        ]
    },
    "policy_catalog": {
        "plan_id": "plan_12345",
        "date_of_service": "2024-11-01",
        "entries": [
            {
                "policy_id": "uuid-...",
                "plan_policy_id": "r7108",
                "name": "Evaluation and Management Services",
                "date_effective": "2024-01-01",
                "date_expiration": None,
                "hcpcs_codes": ["99213", "99214", "..."],
                "icd10_cm_codes": ["M79.3", "R51", "..."],
                "policy_text": "# Evaluation and Management Services\n\n..."
            }
        ]
    },
    "policy_text": "# Evaluation and Management Services\n\n...",
    "error": None
}
```

## Coverage Outcomes
| Outcome | Meaning |
|---------|---------|
| `meets_medical_policy` | CPT supported AND diagnosis codes supported |
| `not_covered_by_medical_policy` | CPT NOT found in policy HCPCS list |
| `dx_not_supported_by_policy` | CPT supported BUT no diagnosis codes match policy ICD-10 list |
| `uncertain` | No CPT code, no policies found, or evaluation error |

## LLM Sub-Steps
| Sub-step | When | Model class | Max tokens | Temperature |
|----------|------|-------------|------------|-------------|
| Policy selection (`_select_policy_llm`) | Only when ≥2 policies match the CPT code | `PolicySelectionOutput` | 3 200 | 0.0 |
| Text verification (`_verify_coverage_llm`) | Always when selected policy has text | `CoverageVerificationOutput` | 3 200 | 0.0 |

Text verification uses two tools (`search_policy_text`, `check_code_coverage`) with max 5 tool iterations. Tool calls are deduplicated per invocation via an in-memory cache (duplicate calls return `_cache_note`).

## Error Handling
| Condition | Behaviour |
|-----------|----------|
| `POLICYBOT_API_KEY` not set | Raises `RuntimeError` during `__init__` |
| No denied service lines | Returns `error="No denied service lines to evaluate"` with empty results |
| PolicyBot API error for a CPT | Logged as WARNING; that CPT yields no catalog entries |
| Policy text fetch failure for a specific policy | Logged as WARNING; `policy_text=None` for that entry — text verification skipped |
| LLM policy selection failure | Logs WARNING; falls back to first candidate |
| LLM text verification failure | Logs ERROR; returns `PolicyTextVerification(policy_text_available=True, adjusted_outcome=None)` |
| `ValidationError` on final output | Returns `{"policy_evaluation": {}, "policy_catalog": <empty>, "policy_text": None, "error": "<msg>"}` |
| Any other exception | Same as `ValidationError` path above |

## Dependencies
- `haystack`: Component framework
- `pydantic`: Data validation
- `requests`: HTTP client for PolicyBot API
- `python-dotenv`: Environment variable loading

## Notes
- `policy_catalog` is a new output (version_sprint5): passed directly to `ServiceLineRecommender` so the SLR agent can use `select_policy` and `check_code_coverage` against the same rich policy data without additional API calls.
- Policy text fetches for all catalog entries are parallelised (up to 8 concurrent threads). Individual fetch failures are logged as WARNINGs and never block the run (affected `PolicyEntry.policy_text` is `None`; text verification step is skipped for that line).
- `PolicyCatalog` deduplicates by `policy_id` across all denied CPT codes. The `policy_text` output concatenates each unique `PolicyEntry.policy_text` separated by `"\n\n" + "="*80 + "\n\n"`.
- `POLICYBOT_GET_POLICY_TEXT_URL` must end with `?policy_id=` (or equivalent); `policy_id` is appended directly.

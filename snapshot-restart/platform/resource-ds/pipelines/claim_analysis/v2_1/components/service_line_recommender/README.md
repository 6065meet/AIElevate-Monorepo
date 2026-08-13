# ServiceLineRecommender Component

## Overview
Haystack component that recommends a remediation path for each denied service line using
tool-enabled LLM reasoning. The agent verifies recommendations against payer policy via three
inline tool calls before producing its final output — no separate `PolicyVerificator` or
`ConsensusMediator` step is needed (those components are unwired).

## Inputs
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `working_memory` | `Dict[str, Any]` | Yes | Full claim data with `service_lines` |
| `denial_analysis` | `Dict[str, Any]` | Yes | Output from `DenialAnalyzer` |
| `coverage_analysis` | `Dict[str, Any]` | Yes | `policy_evaluation` output from `CoverageEvaluator` |
| `policy_text` | `Optional[str]` | No | Concatenated policy text from `CoverageEvaluator` (enables `search_policy_text`) |
| `policy_catalog` | `Optional[Dict[str, Any]]` | No | `PolicyCatalog` dict from `CoverageEvaluator` (enables `select_policy` and richer `check_code_coverage`) |
| `hopi_analysis` | `Optional[Dict[str, Any]]` | No | Output from `ClinicalHOPI` |
| `physical_exam_analysis` | `Optional[Dict[str, Any]]` | No | Output from `ClinicalPhysicalExam` |
| `dap_analysis` | `Optional[Dict[str, Any]]` | No | Output from `ClinicalDAP` |
| `orders_analysis` | `Optional[Dict[str, Any]]` | No | Output from `ClinicalOrders` |

## Outputs
| Field | Type | Description |
|-------|------|-------------|
| `recommendations` | `List[Dict]` | One `ServiceLineRecommendation` per denied line |
| `errors` | `Optional[str]` | Error message if the step failed; `None` on success |

## Output Contract — ServiceLineRecommendation
| Field | Required | Type | Notes |
|-------|----------|------|-------|
| `referenceId` | ✔ | `str` | Injected from `denied_service_lines[n].referenceId` — not produced by the model |
| `action_path` | ✔ | `Literal["corrected_claim","appeal_admin","unclear"]` | See Action Path Rules |
| `denial_root_cause` | ✔ | `str` | Controlled vocab: `frequency_limit` · `benefit_maximum` · `prior_auth_missing` · `medical_necessity` · `coding_error_icd10` · `policy_exclusion` · `timely_filing` · `unclear` |
| `reasoning` | ✔ | `str` | Full chain-of-thought — tools called, passages found, clinical evidence used, decision rationale |
| `policy_evidence` | ✔ | `List[str]` | 1–5 direct quotes / paraphrases from `search_policy_text` results; non-empty when policy text was searched |
| `clinical_support_points` | ✔ | `List[str]` | 1–5 specific clinical facts (source + finding) from HOPI/DAP/exam/orders |
| `recommended_icd10_codes` | | `List[str]` | Non-empty only for `corrected_claim`; verified by `check_code_coverage` and clinical record |
| `icd10_rationale` | | `Optional[str]` | `corrected_claim` only: one sentence per code explaining accuracy improvement and clinical source |
| `recommended_procedure_code` | | `Optional[str]` | `null` unless proven transcription error |
| `appeal_arguments` | | `List[str]` | 3–6 sentences (as list items) citing specific policy language AND clinical finding; non-empty for `appeal_admin` |
| `appeal_strength` | | `Optional[Literal["strong","moderate","weak"]]` | `appeal_admin` only — likelihood of appeal success |
| `documentation_needed` | | `List[str]` | Concrete, actionable document checklist for `appeal_admin` |
| `summary` | ✔ | `str` | 1–3 sentence action with appeal grounds or ICD-10 basis |
| `confidence_score` | ✔ | `float` | 0.0–1.0 |

## Action Path Rules
| Path | Use when |
|------|----------|
| `corrected_claim` | Denial caused by **incorrect ICD-10 codes** AND corrected codes are supported by policy AND documented in clinical record. CPT change only allowed for proven transcription errors. |
| `appeal_admin` | Frequency limits (`CO119`/`N640`), benefit maximum, prior auth, medical necessity, coverage exclusion |
| `unclear` | Evidence insufficient or contradictory |

> **CPT immutability:** the service has already been rendered. Recommending a different CPT is
> inappropriate and potentially fraudulent. This is enforced in both the model schema and the system prompt.

## Tools Available to the Agent
| Tool | Description |
|------|-------------|
| `select_policy(procedure_code, clinical_context)` | List catalog policies covering a CPT. Returns candidates with name, effective dates, code-list counts, and an ICD-10 sample (first 10 codes). Call this first when multiple policies may exist. |
| `search_policy_text(query, top_k)` | BM25 search over full policy text. Requires `policy_text` input. Returns empty results (with a stop hint) when BM25 score is 0.0 for all chunks. |
| `check_code_coverage(procedure_code, diagnosis_codes, policy_id)` | Two-path deterministic lookup. **Catalog path** (when `policy_id` is supplied and found): checks full HCPCS + ICD-10 code lists from the `PolicyCatalog`. **Fallback path** (no `policy_id`): walks pre-evaluated `lineResults` from `CoverageEvaluator`. Returns coverage outcome, matched/unmatched DX codes. |

Max 5 tool iterations per line (hard cap in `AgentRunner`). Duplicate tool calls with identical arguments return a cached result plus a `_cache_note` warning to conserve iterations.

## Populated Output Example (appeal_admin)
```json
{
  "referenceId": "78202A35-...",
  "action_path": "appeal_admin",
  "denial_root_cause": "frequency_limit",
  "reasoning": "search_policy_text returned the chronic care management frequency clause limiting 99487 to once per calendar month per beneficiary. check_code_coverage confirmed CPT 99487 is listed but E78.2 and I10 are not in the ICD-10 list for this policy. Clinical context shows HTN and HLD documented at the 2024-11-01 encounter. Because the denial is a frequency/benefit-max issue rather than a coding error, appeal_admin is appropriate.",
  "policy_evidence": [
    "Policy sec 4.2: 'Complex chronic care management (99487) is covered once per calendar month per beneficiary when medical necessity is documented.'",
    "Policy sec 6.1: 'Frequency limits apply regardless of the number of chronic conditions managed during the billing period.'"
  ],
  "clinical_support_points": [
    "HOPI 2024-11-01: Patient presents for 6-month follow-up for HTN; reports chest discomfort, edema, dizziness, dyspnea.",
    "DAP 2024-11-01: HTN (I10) documented, target SBP <130 documented; HLD (E78.2) well-controlled on statin per 9/2024 labs.",
    "Orders 2024-09-30: Echo EF 60-65% — preserved cardiac function supporting ongoing CCM eligibility."
  ],
  "recommended_icd10_codes": [],
  "icd10_rationale": null,
  "recommended_procedure_code": null,
  "appeal_arguments": [
    "Per policy section 4.2, complex CCM (99487) is covered once per calendar month when medical necessity is documented.",
    "The patient's 2024-11-01 encounter documents active management of HTN (I10), HLD (E78.2), mild mitral regurgitation (I34.0), and atypical chest pain (R07.9) — four concurrent chronic conditions meeting the complex CCM threshold.",
    "Clinical notes confirm medication review, lab interpretation, care-plan update, and coordination of care, all required elements of 99487."
  ],
  "appeal_strength": "strong",
  "documentation_needed": [
    "Clinical encounter note from 2025-01-22 documenting CCM time log (≥60 min staff time)",
    "Patient consent form for CCM enrollment",
    "Prior months\' CCM billing dates to evidence this is the first bill in the calendar month",
    "Physician attestation of medical necessity for complex CCM"
  ],
  "summary": "Appeal as frequency/benefit-maximum denial: policy sec 4.2 covers 99487 once monthly when medically necessary, and the 2024-11-01 encounter documents four chronic conditions actively managed, satisfying the complex CCM threshold.",
  "confidence_score": 0.82
}
```

## Quick Reference — Wiring Snippet
```python
ce = coverage_evaluator.run(working_memory=wm, denial_analysis=da)
slr_result = recommender.run(
    working_memory=wm,
    denial_analysis=da,
    coverage_analysis=ce["policy_evaluation"],
    policy_text=ce["policy_text"],
    policy_catalog=ce["policy_catalog"],
    hopi_analysis=hopi["hopi_analysis"],
    physical_exam_analysis=pe["physical_exam_analysis"],
    dap_analysis=dap["dap_analysis"],
    orders_analysis=orders["orders_analysis"],
)
recommendations = slr_result["recommendations"]
```

## Error States
| Condition | Behaviour |
|-----------|-----------|
| No denied service lines | Returns `{"recommendations": [], "errors": None}` |
| Denied line missing `referenceId` | Skipped with WARNING log |
| LLM structured output failure (all 4 attempts) | `RuntimeError` propagated; component returns `{"recommendations": [], "errors": "<msg>"}` |
| `policy_text` absent | `search_policy_text` returns `{"error": "No policy text available for this claim."}` |
| `policy_catalog` absent | `select_policy` returns `{"error": "No policy catalog available…"}`; `check_code_coverage` falls back to `lineResults` |
| `policy_id` not in catalog | `check_code_coverage` returns error with hint to call `select_policy` first |

## Environment Variables
| Variable | Required | Description |
|----------|----------|-------------|
| `QWEN3_API_KEY` | Yes | LLM API key |
| `QWEN3_BASE_URL` | Yes | LLM endpoint URL |

## Temperature
**0.3** — moderate: allows reasoning flexibility while keeping recommendations grounded.

## LLM Configuration
| Setting | Value |
|---------|-------|
| Model | `inclusionAI/Qwen3-32B-AWorld` |
| `max_tokens` | `32000` |
| `final_structured_retries` | `3` (4 total attempts including initial) |
| Thinking tags | Stripped automatically (`<think>…</think>` and `<tool_call>…</tool_call>`) |

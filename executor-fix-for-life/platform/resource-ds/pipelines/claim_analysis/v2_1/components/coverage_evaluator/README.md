# CoverageEvaluator Component

## Overview
CoverageEvaluator is a Haystack component that evaluates denied service lines against payer medical policies using the PolicyBot API. It performs deterministic code list checks and fetches full policy text for downstream BM25 retrieval.

## Purpose
This component:
1. Fetches relevant medical policies from PolicyBot API based on CPT/HCPCS codes
2. Runs deterministic checks against policy code lists (HCPCS and ICD-10)
3. Evaluates coverage for each denied service line
4. Fetches full policy text for downstream BM25 retrieval (always enabled)

## Inputs
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `working_memory` | Dict[str, Any] | Yes | Structured claim data with service_lines |
| `denial_analysis` | Dict[str, Any] | Yes | Output from DenialAnalyzer component |

## Outputs
| Field | Type | Description |
|-------|------|-------------|
| `policy_evaluation` | Dict[str, Any] | MedicalPolicyAgentOutput with line-level evaluations |
| `policy_text` | Optional[str] | Concatenated full policy text (deduplicated) |
| `error` | Optional[str] | Error message if evaluation failed, None otherwise |

## Configuration
**Required:**
- `plan_id`: Plan ID for PolicyBot policy lookup (constructor parameter)
- `POLICYBOT_API_KEY`: Environment variable for PolicyBot API authentication

## Usage
```python
from dotenv import load_dotenv
from components.coverage_evaluator.component import CoverageEvaluator

load_dotenv(override=True)

# Initialize component with plan ID
evaluator = CoverageEvaluator(plan_id="plan_12345")

# Run evaluation
result = evaluator.run(
    working_memory=working_memory_dict,
    denial_analysis=denial_analysis_dict
)

# Access results
policy_eval = result["policy_evaluation"]  # Line-level evaluations
policy_text = result["policy_text"]        # Full policy text
error = result["error"]                    # None if successful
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
                "coverageReason": "CPT 99213 found in policy; 2 diagnosis code(s) match policy ICD-10 list",
                "policyPlanId": "policy_789",
                "policyCodeSupport": {
                    "cpt_supported": True,
                    "dx_supported_any": True,
                    "matched_dx_codes": ["M79.3", "R51"],
                    "policy_icd10_count": 450,
                    "dx_suggestions": []
                },
                "confidence": 0.9
            }
        ]
    },
    "policy_text": "# Medical Policy Name\n\nPolicy description...",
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

## Error Handling
- Missing `POLICYBOT_API_KEY`: Raises RuntimeError during initialization
- No denied service lines: Returns error message with empty results
- PolicyBot API errors: Logged and handled gracefully (line outcome = "uncertain")
- Validation errors: Returns error message with empty policy_evaluation

## Dependencies
- `haystack`: Component framework
- `pydantic`: Data validation
- `requests`: HTTP client for PolicyBot API
- `python-dotenv`: Environment variable loading

## Notes
- Uses **Option B** design: Always fetches full policy text for downstream BM25
- Treats enrichment failures as errors (fail-fast approach)
- Does NOT use LLM for payer→policy mapping (uses provided plan_id)
- Policy text is deduplicated (multiple lines may reference same policy)
- Diagnosis code suggestions based on 3-character stem matching

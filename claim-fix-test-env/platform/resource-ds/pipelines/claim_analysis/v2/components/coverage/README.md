# Coverage Component

> **Type**: LLM Agent + Gateway (Hybrid)
>
> **Status**: Draft

Evaluates denied healthcare claim service lines against medical policies to determine coverage eligibility. This component combines an LLM-based payer-to-policy mapper with PolicyBot API queries to assess whether CPT and diagnosis codes are covered under the applicable medical policy.

## Component Context

```mermaid
flowchart LR
    subgraph stage1["Stage 1: Claim Input"]
        A[ClaimRetrieval]
    end

    subgraph stage2["Stage 2: Policy Resolution"]
        B[PayerPolicyMapper]
        C[["CoverageEvaluator"]]
    end

    subgraph stage3["Stage 3: Remediation"]
        D[ServiceLineAgent]
        E[RecommendationAgent]
    end

    A -->|"working_memory: dict"| B
    B -->|"plan_id: str"| C
    C -->|"coverage_results: MedicalPolicyAgentOutput"| D
    D -->|"remediation"| E

    style C fill:#e1f5fe,stroke:#01579b,stroke-width:2px
```

### Data Flow / Processing Logic

```mermaid
flowchart TD
    subgraph Inputs["Inputs"]
        I1["working_memory: dict"]
        I2["plan_id: str"]
    end

    subgraph Processing["Coverage Evaluation"]
        direction TB
        P1[1. Extract denied service lines from working_memory]
        P2[2. For each line, get CPT code]
        P3[3. Query PolicyBot API for matching policies]
        P4[4. Check if CPT is in policy HCPCS list]
        P5[5. Check if any DX codes match policy ICD-10 list]
        P6[6. Determine coverage outcome + confidence]

        P1 --> P2 --> P3 --> P4 --> P5 --> P6
    end

    subgraph Outputs["Outputs"]
        O1["MedicalPolicyAgentOutput"]
    end

    I1 --> P1
    I2 --> P3
    P6 --> O1
```

### Integration Points

| Direction | Component | Connection | Data Type |
|-----------|-----------|------------|-----------|
| **Receives from** | `ClaimTransform` | `.working_memory` → `wm` | `dict[str, Any]` |
| **Receives from** | `PayerPolicyMapper` | `.policy_name` → `plan_id` | `str` |
| **Sends to** | `ServiceLineAgent` | `.lineResults` → coverage context | `MedicalPolicyAgentOutput` |

## Interface

### Main Functions

This component exposes two main functions:

#### 1. `run_payer_policy_mapper_agent`

Maps payer names to canonical policy names using LLM.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `name_and_aliasName` | `str` | Yes | Combined payer name and alias (e.g., "UHC Medicare Advantage") |

| Returns | Type | Description |
|---------|------|-------------|
| `PayerPolicyMapping` | `PayerPolicyMapping` | Contains `policy_name`, `category`, and `reason` |

#### 2. `run_medical_policy_agent`

Evaluates all denied service lines against medical policy.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `wm` | `dict[str, Any]` | Yes | Working memory containing `service_lines` array |
| `plan_id` | `str` | Yes | Policy plan identifier (e.g., "medicare_cms") |

| Returns | Type | Description |
|---------|------|-------------|
| `dict[str, Any]` | `MedicalPolicyAgentOutput` (as dict) | Contains `planId` and `lineResults` array |

### Pipeline Wiring Example

```python
from haystack import Pipeline

pipeline = Pipeline()

# Add components
pipeline.add_component("claim_transform", ClaimTransformComponent())
pipeline.add_component("payer_mapper", PayerPolicyMapperComponent())
pipeline.add_component("coverage", CoverageEvaluatorComponent())
pipeline.add_component("service_line", ServiceLineComponent())

# Wire connections
pipeline.connect("claim_transform.working_memory", "payer_mapper.payer_info")
pipeline.connect("claim_transform.working_memory", "coverage.wm")
pipeline.connect("payer_mapper.plan_id", "coverage.plan_id")
pipeline.connect("coverage.output", "service_line.coverage_results")
```

## Output Models

### MedicalPolicyAgentOutput

```json
{
  "planId": "medicare_cms",
  "lineResults": [
    {
      "referenceId": "SL001",
      "lineNumber": "01",
      "procedureCode": "93880",
      "diagnosisCodes": ["I73.9"],
      "coverageOutcome": "meets_medical_policy",
      "coverageReason": "CPT 93880 and at least one diagnosis code...",
      "policyPlanId": "policy_123",
      "policyCodeSupport": {
        "cpt_supported": true,
        "dx_supported_any": true,
        "matched_dx_codes": ["I73.9"],
        "policy_icd10_count": 150,
        "dx_suggestions": []
      },
      "confidence": 0.9
    }
  ]
}
```

### Coverage Outcomes

| Outcome | Confidence | Description |
|---------|------------|-------------|
| `meets_medical_policy` | 0.9 | CPT and at least one DX code are in the policy |
| `not_covered_by_medical_policy` | 0.95 | CPT code is not in the policy HCPCS list |
| `dx_not_supported_by_policy` | 0.6 | CPT is covered but no DX codes match |
| `uncertain` | 0.2-0.4 | Missing data or no policy found |

### PayerPolicyMapping

```json
{
  "policy_name": "UHC Medicare Advantage",
  "category": "uhc_medicare_advantage",
  "reason": "Text contains 'UHC' and 'Medicare Advantage'"
}
```

## Edge Cases

| Scenario | Behavior | Output |
|----------|----------|--------|
| No procedure code on line | Skips evaluation | `coverageOutcome: "uncertain"`, `confidence: 0.2` |
| No policies found for CPT | Cannot determine coverage | `coverageOutcome: "uncertain"`, `confidence: 0.4` |
| CPT supported but no DX match | Partial coverage | `coverageOutcome: "dx_not_supported_by_policy"`, `confidence: 0.6` |
| PolicyBot API error | Raises exception | `requests.HTTPError` |
| LLM returns invalid JSON | Retries with repair prompt | Valid output or `RuntimeError` |

### Error Handling

- **PolicyBot API errors**: Raises `requests.HTTPError` (no retry currently)
- **Missing API key**: Raises `RuntimeError("POLICYBOT_API_KEY not found in environment")`
- **LLM validation errors**: Retries with schema repair prompt, then raises `RuntimeError`
- **Empty LLM response**: Raises `RuntimeError("Payer→Policy Mapper agent returned empty result")`

## Dependencies

### External Services

| Service | Purpose | Required | Failure Mode |
|---------|---------|----------|--------------|
| PolicyBot API | Query medical policies by plan + HCPCS codes | Yes | Raises `HTTPError` |
| LLM (Qwen3-32B-AWorld) | Map payer names to canonical policies | Yes | Raises `RuntimeError` after retries |

### Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `POLICYBOT_API_KEY` | Authentication for PolicyBot API | Yes | — |
| `QWEN3_BASE_URL` | Base URL for Qwen3 LLM API | Yes | — |
| `QWEN3_API_KEY` | Authentication for Qwen3 API | Yes | — |

## Usage Examples

### Basic Usage - Payer Mapping

```python
from components.coverage.component import run_payer_policy_mapper_agent

# Map payer to canonical policy
result = run_payer_policy_mapper_agent("UHC Medicare Advantage")
print(result.policy_name)  # "UHC Medicare Advantage"
print(result.category)     # "uhc_medicare_advantage"
```

### Basic Usage - Coverage Evaluation

```python
from components.coverage.component import run_medical_policy_agent

# Working memory with denied service lines
working_memory = {
    "service_lines": [
        {
            "submission": {
                "referenceId": "SL001",
                "lineNumber": "01",
                "procedureCode": "93880",
                "diagnosisCodes": [{"code": "I73.9"}]
            },
            "remittance": {
                "status": "denial"
            }
        }
    ]
}

result = run_medical_policy_agent(working_memory, "medicare_cms")
for line in result["lineResults"]:
    print(f"Line {line['lineNumber']}: {line['coverageOutcome']}")
    print(f"  Reason: {line['coverageReason']}")
    print(f"  Confidence: {line['confidence']}")
```

### Supported Policies

The payer mapper recognizes these canonical policy names:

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

## Research Origin

**Original file**: `self-optimizing-multi-agent-ecosystem/agents_v4/coverage.py`

**Original functions**:
- `run_payer_policy_mapper_agent` - LLM payer mapping
- `run_medical_policy_agent` - Coverage evaluation
- `find_policies` - PolicyBot API integration
- `_evaluate_medical_policy_for_claim_sync` - Core evaluation logic

**Key adaptations for production**:
1. Separated prompts into `prompts.py`
2. Separated models into `models.py`
3. Extracted utility functions to `utils.py`
4. Removed hardcoded path manipulation
5. Organized as pipeline component structure

## Open Questions

- [ ] Should PolicyBot API calls have retry logic with backoff?
- [ ] Should this be refactored into separate Haystack `@component` classes?
- [ ] How should the component handle partial failures (some lines succeed, others fail)?
- [ ] Should `dx_suggestions` be limited to a smaller set with smarter filtering?

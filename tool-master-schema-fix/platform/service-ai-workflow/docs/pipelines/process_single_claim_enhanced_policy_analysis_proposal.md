# Proposed Policy Analysis Changes for `process_single_claim_enhanced`

## Status

Proposed design for review with Data Science. This document describes a
recommended change to the enhanced coverage-analysis behavior. It is not the
current production behavior unless and until the implementation is approved and
merged.

## Summary

The current enhanced policy-analysis flow correctly starts from upstream
`policy_bot_enrichment`, resolves shortlisted policy details, selects a policy,
and performs deterministic and text-based verification. The remaining issue is
that deterministic evaluation is still largely policy-type agnostic.

Today, the evaluator treats a selected policy as though it were always a
medical-necessity policy:

- CPT not present in `hcpcs_codes` becomes `not_covered_by_medical_policy`
- CPT present and diagnosis present in `icd10_cm_codes` becomes
  `meets_medical_policy`
- CPT present and diagnosis not present in `icd10_cm_codes` becomes
  `dx_not_supported_by_policy`

That logic works reasonably for `MEDICAL_POLICY`, but it becomes misleading for
other policy types such as `PRIOR_AUTH_POLICY`, `PAYMENT_POLICY`, and
`PROVIDER_MANUAL`.

The proposed change is to make deterministic policy evaluation
**policy-type-aware**:

- `MEDICAL_POLICY` remains eligible for medical-policy outcomes.
- non-medical policy types remain visible to selection, verification, and the
  downstream agent toolset, but default to conservative `uncertain` outcomes
  unless the output contract is expanded in the future.

## Problem Statement

The enhanced policy-analysis flow now has the correct upstream/downstream
boundary:

- upstream master schema owns plan resolution and candidate-policy discovery
- downstream enhanced coverage owns shortlist hydration, policy selection,
  policy-text fetch, verification, and final coverage output

However, the final deterministic evaluator still assumes that every selected
policy answers the same question: "Does this service line meet medical policy?"

That assumption is too strong.

Different policy types answer different questions:

- `MEDICAL_POLICY` usually answers clinical coverage or medical-necessity
  questions.
- `PRIOR_AUTH_POLICY` usually answers authorization applicability questions.
- `PAYMENT_POLICY` usually answers reimbursement, modifier, bundling, or edit
  questions.
- `PROVIDER_MANUAL` usually provides guidance or rules text, but may not be
  authoritative for line-level clinical coverage.

If these are all forced through the same CPT/DX evaluator, the system produces
false precision. The most common failure mode is that an empty
`icd10_cm_codes` list is interpreted as diagnosis non-support, even when the
policy type suggests diagnosis matching is not the relevant gating criterion.

## Why This Matters

This affects both correctness and explainability.

### Correctness

A `PRIOR_AUTH_POLICY` with the line CPT in `hcpcs_codes` and an empty
`icd10_cm_codes` list should not automatically become
`dx_not_supported_by_policy`. That is likely a category error, not a real
medical-necessity conclusion.

### Explainability

The downstream service-line agent uses policy context to explain denials and
recommend next actions. A payment policy may be the most relevant document for a
modifier or bundling denial, even if it should not produce a
`meets_medical_policy` verdict.

### Operational Safety

When policy type is not respected, the system can appear more confident than the
underlying evidence supports. In remediation workflows, this is a worse failure
mode than returning a conservative `uncertain`.

## Current Flow

The current enhanced flow already includes the right data movement and shortlist
resolution pattern.

```mermaid
flowchart TD
    A[ClaimRetrieverNode<br/>reads master_schema claim]
    B[ClaimFormatterNode<br/>exposes service_lines + policy_bot_enrichment]
    C[DenialSynthesizerEnhancedNode]
    D[CoverageAnalysisEnhancedNode]
    E[Match denied line to upstream<br/>policy_bot_enrichment]
    F[Resolve shortlisted policies<br/>via query_policies]
    G[Select best-fit policy]
    H[Fetch selected policy text]
    I[Deterministic evaluation<br/>currently type-agnostic]
    J[Policy-text verification]
    K[coverage_by_line + policy_catalog]

    A --> B
    B --> C
    B --> D
    C --> D
    D --> E --> F --> G
    G --> H
    G --> I
    H --> J
    I --> J
    J --> K
```

## Proposed Flow

The proposed change is not to the data boundary, shortlist hydration, or policy
selection. The change is specifically in the deterministic evaluation layer and
its interpretation of policy type.

```mermaid
flowchart TD
    A[ClaimRetrieverNode<br/>reads master_schema claim]
    B[ClaimFormatterNode<br/>exposes service_lines + policy_bot_enrichment]
    C[DenialSynthesizerEnhancedNode]
    D[CoverageAnalysisEnhancedNode]
    E[Match denied line to upstream<br/>policy_bot_enrichment]
    F[Resolve shortlisted policies<br/>via query_policies]
    G[Select best-fit policy]
    H[Determine policy type<br/>MEDICAL / PRIOR_AUTH / PAYMENT / MANUAL / other]
    I[Type-aware deterministic evaluation]
    J[Fetch selected policy text]
    K[Policy-text verification<br/>with policy type in context]
    L[coverage_by_line + policy_catalog]

    A --> B
    B --> C
    B --> D
    C --> D
    D --> E --> F --> G --> H --> I
    G --> J
    H --> K
    J --> K
    I --> K
    K --> L
```

## Source Data and Reasoning Basis

### Where policy candidates come from

Upstream `policy_bot_enrichment` stores compact per-line policy shortlist
metadata:

- `line_reference_id`
- `cpt`
- `payer`
- `plan`
- `relevant_policies[*].id`
- `relevant_policies[*].title`
- `relevant_policies[*].score`
- `relevant_policies[*].type`
- `relevant_policies[*].date_active`
- `relevant_policies[*].description`

This upstream payload is enough to:

- join the denied line to a service-line-specific shortlist
- preserve plan context
- preserve policy IDs
- preserve policy type

It is not enough to perform deterministic code screening by itself.

### Where `hcpcs_codes` and `icd10_cm_codes` come from

The downstream enhanced coverage path resolves the shortlisted IDs by calling
`query_policies(plan_id, cpt_code)`, then filtering that response back down to
the shortlisted policy IDs.

That detailed response is the real source for:

- `plan_policy_id`
- `hcpcs_codes`
- `icd10_cm_codes`
- date fields in the detailed shape

This means the proposed change does **not** alter where code lists come from. It
alters only how those lists are interpreted once the selected policy's type is
known.

## Example PolicyBot Detail Payload

The following real-world-style `query_policies` response shape is representative
of what the downstream resolver already uses:

```json
{
  "id": "91bd37d6-a211-4b51-9842-57165c669a36",
  "name": "UnitedHealthcare National Gold Card Program CPT Code List",
  "plan_policy_id": "00254-clinical-qrg",
  "type": "PRIOR_AUTH_POLICY",
  "date_effective": "2025-03-17",
  "date_expiration": null,
  "hcpcs_codes": ["93298", "96130", "99457"],
  "icd10_cm_codes": []
}
```

This is structurally valid and useful, but semantically it should not be
interpreted the same way as a medical-necessity policy with explicit ICD
requirements.

## Example of the Current Misclassification Risk

Consider:

- denied line CPT: `93298`
- denied line diagnoses: `["I10"]`
- selected policy type: `PRIOR_AUTH_POLICY`
- `hcpcs_codes` contains `93298`
- `icd10_cm_codes` is empty

The current evaluator would conclude:

- CPT matched
- no diagnoses matched
- result: `dx_not_supported_by_policy`

That conclusion is too strong. An empty diagnosis list on a prior-auth policy
more likely means the policy is not diagnosis-gated, not that the diagnosis is
unsupported.

## Proposed Evaluation Semantics

### Guiding principle

Only produce medical-policy outcomes when the selected policy type is actually
capable of supporting a medical-policy conclusion.

### Policy-type mapping

| Policy type | Proposed deterministic treatment | Reasoning |
| --- | --- | --- |
| `MEDICAL_POLICY` | Eligible for `meets_medical_policy`, `not_covered_by_medical_policy`, `dx_not_supported_by_policy` | This is the policy type that most directly supports clinical coverage conclusions. |
| `PRIOR_AUTH_POLICY` | Default to `uncertain` unless and until the output schema is expanded | Prior-auth policies answer authorization applicability questions, not necessarily medical-necessity questions. |
| `PAYMENT_POLICY` | Default to `uncertain` | Payment policies are operationally relevant, but a CPT/DX match does not justify a clinical coverage conclusion. |
| `PROVIDER_MANUAL` | Default to `uncertain` | Provider manuals are guidance documents and often lack strict line-level clinical gating semantics. |
| unknown / other | Default to `uncertain` | Unknown types should be handled conservatively. |

## Proposed Detailed Rules

### `MEDICAL_POLICY`

If the selected policy type is `MEDICAL_POLICY`:

1. If both `hcpcs_codes` and `icd10_cm_codes` are absent:
   - outcome: `uncertain`
   - rationale: structured policy detail is insufficient
2. If CPT is not in `hcpcs_codes`:
   - outcome: `not_covered_by_medical_policy`
3. If CPT is in `hcpcs_codes` and any diagnosis is in `icd10_cm_codes`:
   - outcome: `meets_medical_policy`
4. If CPT is in `hcpcs_codes`, ICD list exists, and no diagnosis matches:
   - outcome: `dx_not_supported_by_policy`
5. If CPT is in `hcpcs_codes` but ICD list is empty:
   - outcome: `uncertain`
   - rationale: the policy is medical in type, but the detailed payload does not
     provide diagnosis criteria

This is the only branch that should emit explicit medical-policy outcomes.

### `PRIOR_AUTH_POLICY`

If the selected policy type is `PRIOR_AUTH_POLICY`:

1. If no structured code lists are available:
   - outcome: `uncertain`
2. If CPT is present in `hcpcs_codes`:
   - outcome: `uncertain`
   - rationale: the policy may apply to authorization, but does not directly
     establish medical-policy support
3. If CPT is not present:
   - outcome: `uncertain`
   - rationale: the selected policy may not govern this line, but the correct
     conclusion is still not a medical-policy failure

### `PAYMENT_POLICY`

If the selected policy type is `PAYMENT_POLICY`:

1. If structured code lists are absent:
   - outcome: `uncertain`
2. If CPT is present or absent:
   - outcome: `uncertain`
   - rationale: payment-policy applicability is important, but it should inform
     recommendation logic and policy evidence, not medical-policy classification

### `PROVIDER_MANUAL`

If the selected policy type is `PROVIDER_MANUAL`:

1. Preserve it for downstream tool use and policy evidence
2. Default deterministic result to `uncertain`

### Unknown or New Types

If a new type appears:

1. log the unseen type
2. preserve the policy in `policy_catalog`
3. default the deterministic result to `uncertain`

This keeps the system forward-compatible and avoids overconfident output.

## Why `uncertain` Is The Right Default For Non-Medical Types

The current `CoverageLineEnhanced` output model supports:

- `meets_medical_policy`
- `not_covered_by_medical_policy`
- `dx_not_supported_by_policy`
- `uncertain`

There is no current output value for:

- authorization policy applies
- payment policy applies
- provider manual guidance identified

Because the schema is not yet expressive enough to represent those distinct
cases, `uncertain` is the least misleading choice. It preserves honesty in the
coverage output while still allowing the downstream agent to consume the policy
itself from `policy_catalog`.

## Why These Policies Should Still Be Selected and Preserved

Returning `uncertain` does **not** mean the policy is unimportant.

These policies remain useful for:

- downstream service-line agent reasoning
- denial explanation
- modifier and bundling analysis
- prior-auth discussion
- fallback comparison against other shortlisted policies
- policy-text evidence shown to the agent

This is why the current shortlist-resolution design should remain in place:

- resolve the full upstream shortlist
- select the best-fit policy
- keep all resolved shortlisted policies in `policy_catalog`

That preserves both evaluation accuracy and agent usefulness.

## Example Scenarios

### Scenario 1: Medical policy with explicit diagnosis support

Input:

- type: `MEDICAL_POLICY`
- CPT: `27447`
- diagnoses: `["M17.11"]`
- `hcpcs_codes`: `["27447"]`
- `icd10_cm_codes`: `["M17.11", "M17.12"]`

Result:

- `meets_medical_policy`

Reason:

- this is a clinically scoped policy and both CPT and diagnosis support are
  present

### Scenario 2: Medical policy with CPT support but diagnosis mismatch

Input:

- type: `MEDICAL_POLICY`
- CPT: `27447`
- diagnoses: `["S83.241A"]`
- `hcpcs_codes`: `["27447"]`
- `icd10_cm_codes`: `["M17.11", "M17.12"]`

Result:

- `dx_not_supported_by_policy`

Reason:

- this is the correct branch for a medical policy with explicit diagnosis
  criteria and no diagnosis match

### Scenario 3: Prior-auth policy with CPT support and no ICD list

Input:

- type: `PRIOR_AUTH_POLICY`
- CPT: `93298`
- diagnoses: `["I10"]`
- `hcpcs_codes`: `["93298", "96130"]`
- `icd10_cm_codes`: `[]`

Current behavior:

- `dx_not_supported_by_policy`

Proposed behavior:

- `uncertain`

Reason:

- the policy may be relevant to authorization, but it does not justify a
  diagnosis-based clinical coverage conclusion

### Scenario 4: Payment policy selected for a bundling denial

Input:

- type: `PAYMENT_POLICY`
- CPT: `G0506`
- denial context suggests bundling/modifier issue
- policy text discusses bundled services

Current behavior:

- may incorrectly look like a failed medical-policy match

Proposed behavior:

- `uncertain`
- selected policy retained in `policy_catalog`
- downstream agent can still use the policy text to explain the denial

### Scenario 5: Provider manual with no structured code lists

Input:

- type: `PROVIDER_MANUAL`
- `hcpcs_codes`: `[]`
- `icd10_cm_codes`: `[]`

Proposed behavior:

- `uncertain`

Reason:

- policy evidence may still be useful, but deterministic coverage evaluation is
  not strong enough to support a more specific conclusion

## Proposed Implementation Shape

This change is intentionally narrow.

### Files most likely to change

- `app/pipelines/process_single_claim_enhanced/coverage/transforms.py`
- `app/pipelines/process_single_claim_enhanced/coverage/verification.py`
- `app/pipelines/process_single_claim_enhanced/coverage/node.py`
- `tests/test_processors/test_process_single_claim_enhanced/test_coverage_analysis_enhanced.py`

### Main implementation steps

1. read `policy.get("type")` in deterministic evaluation
2. branch evaluation logic by normalized policy type
3. reserve medical-policy outcomes for `MEDICAL_POLICY`
4. return conservative `uncertain` for non-medical types
5. include policy type in verification context and logging
6. add tests covering each major type branch

## Proposed Verification Behavior

The verification stage should continue to run, but with policy type included in
its context. The verifier may still produce useful evidence from:

- policy text
- denial category
- CARC codes
- the selected policy's document type

However, verification should not silently override the deterministic result into
a medical-policy conclusion when the selected policy type is non-medical unless
that behavior is deliberately approved.

In practice, this means:

- keep verification for evidence gathering and reasoning
- constrain final outcome adjustment for non-medical policy types

## Tradeoffs

### Benefits

- fewer false clinical conclusions from non-clinical policy types
- better alignment between policy semantics and output semantics
- safer rollout because unknown types degrade conservatively
- preserved usefulness of non-medical policies for the downstream agent

### Costs

- more outcomes will be `uncertain`
- some existing consumers may perceive a reduction in decisiveness
- without expanding the output schema, non-medical policy applicability cannot
  be represented explicitly

## Alternative Considered

An alternative is to expand the outcome schema immediately to include
type-specific outcomes such as:

- `authorization_policy_applies`
- `payment_policy_applies`
- `provider_guidance_identified`

That is likely the cleaner long-term model, but it is a larger contract change.
The proposal in this document is intentionally narrower:

- fix the misleading medical-policy conclusions first
- preserve the current output contract
- revisit outcome expansion in a later round if the DS team agrees

## Open Questions for Data Science Review

1. Should `MEDICAL_POLICY` with empty `icd10_cm_codes` always return
   `uncertain`, or are there cases where CPT-only support is sufficient?
2. Should `PRIOR_AUTH_POLICY` ever produce a distinct positive outcome in the
   future?
3. Should `PAYMENT_POLICY` be allowed to influence the final coverage outcome,
   or should it remain agent-facing context only?
4. Are there additional policy types in PolicyBot that should receive explicit
   handling on day one?
5. Should verification remain advisory-only for non-medical policy types?

## Recommendation

Approve a narrow type-aware evaluation change with these rules:

- only `MEDICAL_POLICY` can produce explicit medical-policy outcomes
- `PRIOR_AUTH_POLICY`, `PAYMENT_POLICY`, `PROVIDER_MANUAL`, and unknown types
  default to `uncertain`
- all selected and resolved shortlisted policies remain available to the
  downstream agent through `policy_catalog`
- policy type is carried into verification and logging for observability

This keeps the current architecture intact while making policy analysis more
honest, safer, and easier to reason about.

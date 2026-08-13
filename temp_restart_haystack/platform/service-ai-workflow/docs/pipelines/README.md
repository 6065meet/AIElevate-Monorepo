# Pipelines

This directory documents the workflow pipelines owned by `service-ai-workflow`.

Each pipeline document covers:
- purpose and business role
- primary inputs and outputs
- internal stages
- operational notes
- a Mermaid diagram for the pipeline itself

The companion relationships document explains how the pipelines compose into
larger workflow chains.

## Pipeline Index

| Pipeline | Document | Notes |
| --- | --- | --- |
| Build Corpus | [build_corpus.md](./build_corpus.md) | Builds the `plan_corpus` search index used by plan mapping. |
| Plan Mapping | [plan_mapping.md](./plan_mapping.md) | Maps raw payer plan names to canonical plan IDs. |
| Master Schema | [master_schema.md](./master_schema.md) | Builds the canonical master schema claim document. |
| Process Single Claim | [process_single_claim.md](./process_single_claim.md) | Legacy claim remediation workflow. |
| Process Single Claim Enhanced | [process_single_claim_enhanced.md](./process_single_claim_enhanced.md) | Enhanced claim remediation workflow with richer coverage and service-line logic. |
| Process Single Claim Enhanced Policy Proposal | [process_single_claim_enhanced_policy_analysis_proposal.md](./process_single_claim_enhanced_policy_analysis_proposal.md) | Proposed type-aware evaluation change for enhanced policy analysis. |
| Denied Claims Remediation | [denied_claims_remediation.md](./denied_claims_remediation.md) | Batch workflow that stages denied claims, then processes them claim by claim. |
| Chargemaster | [chargemaster.md](./chargemaster.md) | CSV-to-standard-charge extraction and persistence workflow. |

## Relationship Docs

- [relationships.md](./relationships.md)

## High-Level Map

```mermaid
flowchart LR
    BC[Build Corpus]
    PM[Plan Mapping]
    MS[Master Schema]
    PSC[Process Single Claim]
    PSCE[Process Single Claim Enhanced]
    DCR[Denied Claims Remediation]
    CM[Chargemaster]

    BC -->|builds plan_corpus index| PM
    PM -->|canonical payer/plan resolution| MS
    MS -->|master schema document| DCR
    PSC -->|legacy claim remediation path| DCR
    PSCE -->|enhanced claim remediation path| DCR

    CM -. independent .- BC
```

## Registration Notes

Pipelines registered in the runtime registry are loaded through
[app/pipelines/__init__.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/__init__.py)
and stored in
[app/pipelines/registry.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/registry.py).

Not every documented pipeline is registry-backed in the same way:
- `build_corpus`, `plan_mapping`, and `denied_claims_remediation` are explicitly registered.
- `master_schema`, `process_single_claim`, and `process_single_claim_enhanced` are also used as internal sub-pipelines or super-components.
- `chargemaster` is typically invoked through its package-level factory.

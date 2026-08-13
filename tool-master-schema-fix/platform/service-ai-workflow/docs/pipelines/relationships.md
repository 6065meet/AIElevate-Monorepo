# Pipeline Relationships

This document explains how the individual pipelines compose into larger
workflow ecosystems.

## 1. Corpus and Plan Resolution Chain

The plan-resolution path starts with corpus construction and ends inside master
schema generation.

### Flow

1. `BuildCorpusPipeline` writes augmented documents into `plan_corpus`.
2. `PlanMappingPipeline` queries `plan_corpus`, evaluates a canonical plan, and
   caches successful mappings in `plan_mappings`.
3. `MasterSchemaProcessor` invokes the plan-mapping bridge and feeds the result
   into policy enrichment.

### Diagram

```mermaid
flowchart LR
    BC[Build Corpus]
    PC[(plan_corpus)]
    PM[Plan Mapping]
    PMC[(plan_mappings cache)]
    MS[Master Schema]
    PE[Policy enrichment]

    BC --> PC
    PM -->|reads| PC
    PM -->|writes successful mappings| PMC
    PM -->|MappingResult| MS
    MS --> PE
```

## 2. Claim Remediation Chain

The denied-claims remediation workflow is the highest-level claim-processing
orchestrator. It uses master schema generation as a prerequisite step, then
routes into either the legacy or enhanced single-claim path.

### Flow

1. `DeniedClaimsRemediationPipeline` stages denied claims.
2. Phase 2 paginates staged claims and invokes `UnifiedClaimProcessor`.
3. `UnifiedClaimProcessor` runs `MasterSchemaProcessor`.
4. If master schema succeeds, the processor waits for indexing visibility.
5. A runtime dispatcher inside the cached unified pipeline checks the current
   feature-flag state and chooses:
   - `ProcessSingleClaimPipeline`, or
   - `ProcessSingleClaimEnhancedPipeline`
6. Final claim notes and processing status are persisted.

### Diagram

```mermaid
flowchart TD
    DCR[Denied Claims Remediation]
    P1[Phase 1 staging]
    P2[Phase 2 paginated processing]
    UCP[Unified Claim Processor]
    MS[Master Schema]
    IDX[Indexing delay + gate]
    FF{Enhanced feature flag}
    PSC[Process Single Claim]
    PSCE[Process Single Claim Enhanced]
    NOTES[Claim notes push]
    STATUS[Processing status update]

    DCR --> P1
    P1 --> P2
    P2 --> UCP
    UCP --> MS
    MS --> IDX
    IDX --> FF
    FF -->|off| PSC
    FF -->|on| PSCE
    PSC --> NOTES
    PSCE --> NOTES
    NOTES --> STATUS
```

## 3. Legacy vs Enhanced Single-Claim Paths

The legacy and enhanced pipelines solve the same problem but differ in how they
arrive at recommendations.

### Shared downstream contract

Both pipelines converge on the same downstream expectations:
- frontend-ready claim payload
- persisted processed-claim record
- compatibility with unified denied-claims processing

### Contrast

| Concern | Legacy | Enhanced |
| --- | --- | --- |
| Denial synthesis | legacy denial synthesizer | enhanced denial synthesizer |
| Clinical evidence | 4 analyzers + merge | enhanced analyzers + enhanced orchestration |
| Coverage/policy reasoning | simpler legacy path | explicit enhanced coverage analysis |
| Service-line reasoning | legacy orchestrator | enhanced service-line package |
| Downstream contract | shared | shared |

### Diagram

```mermaid
flowchart LR
    UCP[Unified Claim Processor]
    PSC[Legacy single-claim]
    PSCE[Enhanced single-claim]
    FE[Frontend output]
    SAVE[Persisted processed claim]

    UCP --> PSC
    UCP --> PSCE
    PSC --> FE
    PSCE --> FE
    FE --> SAVE
```

## 4. Reference Data Pipelines

Some pipelines exist to prepare durable search or rules corpora rather than to
process claims directly.

### Build Corpus

`BuildCorpusPipeline` prepares the `plan_corpus` index used by plan mapping and
upstream policy resolution.

### ICD-10 Collection

`ICD10CollectionPipeline` prepares the fiscal-year ICD-10 reference indices.
The workflow service owns this operational indexing job now and manages:

- run-scoped writes
- active/inactive promotion
- operational run metadata

The single-claim workflows do not consume those indices yet, but executor now
triggers the ICD-10 build as a prerequisite alongside `build_corpus`.

### Diagram

```mermaid
flowchart LR
    EX[Executor prereq dispatch]
    BC[Build Corpus]
    PC[(plan_corpus)]
    ICD[ICD-10 Collection]
    I10[(icd10_codes / notes / rules)]
    CR[Claim remediation ecosystem]

    EX --> BC
    EX --> ICD
    BC --> PC
    ICD --> I10
    I10 -. future claim-time ICD-10 analysis .- CR
    PC -. readiness gate today .- CR
    I10 -. fiscal-year readiness gate for future consumer .- CR
```

## 5. Independent Operational Pipelines

Not every pipeline participates in the claim-remediation chain.

### Chargemaster

`ChargemasterPipeline` is operationally separate. It processes uploaded CSV data
into standard charge documents and contract status updates.

### Diagram

```mermaid
flowchart LR
    CM[Chargemaster]
    CR[Claim remediation ecosystem]
    BC[Build Corpus / Plan Mapping]

    CM -. separate operational workflow .- CR
    CM -. separate operational workflow .- BC
```

# Master Schema Pipeline

`MasterSchemaProcessor` builds the canonical claim document used by downstream
claim-remediation workflows. It combines encounter metadata, remittance data,
loop reconstruction, diagnosis enrichment, policy enrichment, clinical history,
frontend encounter data, and final persistence.

## Purpose

- generate one normalized master-schema document per claim
- unify financial, clinical, and payer/policy context into one record
- provide a stable document for downstream remediation and note-pushing

## Inputs

- `claim_id`
- `trans_id`
- `connection_id`
- `org_id`

## Outputs

- `claim_id`
- `elastic_write_result`
- `master_schema_json`

## Major Stages

1. Encounter retrieval
2. Parallel financial retrieval
3. Claim-object formation
4. Diagnosis extraction and enrichment
5. Plan mapping + policy enrichment
6. Encounter timestamp derivation
7. Parallel clinical/frontend retrieval
8. 837 reconstruction
9. Master schema assembly
10. Elasticsearch persistence and output mapping

## Diagram

```mermaid
flowchart TD
    A[claim_id trans_id connection_id org_id]
    B[EncounterRetrieverNode]
    C[Financial retrievers<br/>trans detail adjustments loop2300 loop2400 loop2000b]
    D[ClaimFormatterNode]
    E[Diagnosis extractor + retriever + enricher]
    F[PlanMappingBridgeNode]
    G[PolicyEnrichmentNode]
    H[Encounter timestamp]
    I[Clinical retrievers<br/>physical exam HOPI DAP orders frontend]
    J[X837ReconstructorNode]
    K[MasterSchemaAssemblerNode]
    L[ElasticsearchPusherNode]
    M[OutputFormatterNode]

    A --> B
    A --> C
    B --> H
    C --> D
    D --> E
    C --> F
    E --> G
    F --> G
    B --> I
    H --> I
    C --> J
    E --> K
    G --> K
    I --> K
    J --> K
    K --> L
    E --> M
    L --> M
```

## Key Relationships

- consumes plan-mapping output through `PlanMappingBridgeNode`
- produces `master_schema_json` consumed by denied-claims unified claim processing
- provides the canonical claim baseline before single-claim remediation begins

```mermaid
flowchart LR
    PM[Plan Mapping]
    MS[Master Schema]
    UCP[Unified Claim Processor]

    PM --> MS
    MS -->|master_schema_json + save result| UCP
```

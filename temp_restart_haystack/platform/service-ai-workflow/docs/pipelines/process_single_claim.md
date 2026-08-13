# Process Single Claim Pipeline

`ProcessSingleClaimPipeline` is the legacy single-claim remediation workflow.
It retrieves the claim, synthesizes denial context, analyzes clinical evidence,
produces service-line recommendations, validates codes, builds frontend output,
calculates KPIs, and saves the processed claim.

## Purpose

- remediate one claim using the legacy claim-processing strategy
- generate claim-level and service-line-level recommendations
- produce a persisted frontend-ready claim document

## Inputs

- `claim_id`
- `organization_id`

## Outputs

- `save_result`
- `frontend_output`

## Major Stages

1. Claim retrieval and working-memory formatting
2. Denial synthesis
3. Parallel clinical evidence analysis
4. Clinical evidence merge
5. Service-line remediation orchestration
6. Final recommendations and 837 update
7. Code validation and enrichment
8. Frontend transformation
9. KPI calculation
10. Persistence

## Diagram

```mermaid
flowchart TD
    A[claim_id organization_id]
    B[ClaimRetrieverNode]
    C[ClaimFormatterNode]
    D[DenialSynthesizerNode]
    E[ClinicalEvidenceOrchestratorNode]
    F[ServiceLineProcessingOrchestratorNode]
    G[Final recommendations]
    H[Update837AgentNode]
    I[RecToFrontendAgentNode]
    J[CodeSearchAndValidationPipeline]
    K[FrontendTransformNode]
    L[KPICalculatorNode]
    M[SaveProcessedClaimNode]

    A --> B
    B --> C
    B --> D
    C --> D
    C --> E
    D --> E
    D --> F
    E --> F
    C --> F
    F --> G
    F --> I
    G --> H
    F --> J
    C --> K
    I --> K
    J --> K
    H --> K
    K --> L
    L --> M
```

## Relationship to Other Pipelines

The legacy pipeline is a downstream option within unified denied-claims
processing. Unified denied-claims keeps both legacy and enhanced single-claim
pipelines loaded and selects between them at runtime for each claim based on
the current enhanced single-claim feature flag state.

```mermaid
flowchart LR
    UCP[Unified Claim Processor]
    PSC[Process Single Claim]
    PSCE[Process Single Claim Enhanced]

    UCP -->|feature flag off| PSC
    UCP -->|feature flag on| PSCE
```

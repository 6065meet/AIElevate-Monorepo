# Denied Claims Remediation Pipeline

`DeniedClaimsRemediationPipeline` is the batch workflow that retrieves denied
claims, stages them into the processing index, then paginates through
unprocessed claims and runs claim-level remediation one claim at a time.

## Purpose

- discover new denied claims from the source system
- stage them into the claim-processing index
- process the backlog safely with pagination and bounded concurrency
- checkpoint execution progress for observability

## Inputs

- `connection_id`
- `org_id`
- `run_by_timestamp`
- `is_notes`
- `max_concurrent`
- `batch_size`

## Outputs

- timed response with:
  - `status`
  - `execution_id`
  - `claims_processed`
  - `successful_claims`
  - `failed_claims`

## Phase 1: Retrieval and Staging

Phase 1 builds and executes a Haystack graph that:
- retrieves denied claims
- checks whether claims exist
- filters out already-processed claims
- pushes newly eligible claims into the processing index
- waits for indexing visibility

## Phase 2: Paginated Processing

Phase 2:
- retrieves unprocessed staged claims in pages
- chunks them for bounded concurrency
- builds or reuses a unified claim processor
- records progress checkpoints per page and chunk

## Diagram

```mermaid
flowchart TD
    A[connection_id org_id run_by_timestamp]
    B[Connection preflight]
    C[Phase 1<br/>retrieve + filter + push + index wait]
    D[Phase 2<br/>paginate unprocessed claims]
    E[Chunked concurrent processing]
    F[UnifiedClaimProcessor]
    G[Phase2 checkpoints]
    H[Timed response]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    E --> G
    F --> H
    G --> H
```

## Relationship to Other Pipelines

This workflow composes the most important remediation pipelines together.

```mermaid
flowchart LR
    DCR[Denied Claims Remediation]
    UCP[Unified Claim Processor]
    MS[Master Schema]
    PSC[Process Single Claim]
    PSCE[Process Single Claim Enhanced]

    DCR --> UCP
    UCP --> MS
    UCP --> PSC
    UCP --> PSCE
```

## Unified Claim Processor

Inside phase 2, `UnifiedClaimProcessor` executes this chain:

1. `MasterSchemaProcessor`
2. `MasterSchemaResultValidator`
3. `ElasticsearchIndexingDelay`
4. `ShouldProceedGate`
5. runtime single-claim dispatcher
6. `ClaimNotesPusherNode`
7. `ClaimProcessingResultAggregator`
8. `ClaimProcessingStatusElasticUpdateNode`

The `process_single_claim` node is a dispatcher that keeps both legacy and
enhanced single-claim pipelines available inside the cached unified pipeline and
checks the feature flag at execution time for each invocation.

```mermaid
flowchart TD
    A[StoredClaim connection_id is_notes]
    B[MasterSchemaProcessor]
    C[MasterSchemaResultValidator]
    D[ElasticsearchIndexingDelay]
    E[ShouldProceedGate]
    F{Enhanced flag?}
    G[ProcessSingleClaimPipeline]
    H[ProcessSingleClaimEnhancedPipeline]
    I[ClaimNotesPusherNode]
    J[ClaimProcessingResultAggregator]
    K[ClaimProcessingStatusElasticUpdateNode]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F -->|legacy| G
    F -->|enhanced| H
    G --> I
    H --> I
    C --> J
    I --> J
    J --> K
```

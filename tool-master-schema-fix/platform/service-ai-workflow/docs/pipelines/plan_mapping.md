# Plan Mapping Pipeline

`PlanMappingPipeline` resolves noisy payer plan names into canonical plan IDs.
It combines cache lookup, LLM query augmentation, retrieval against the
`plan_corpus` index, evaluation, and cache persistence.

## Purpose

- normalize raw payer-facing plan names
- avoid repeated LLM/retrieval work through cache hits
- return a structured `MappingResult` that downstream pipelines can trust

## Inputs

- `raw_plan_name`
- `payer_number_id`
- `insurance_type_code`

## Outputs

- `MappingResult`
  - `plan_id`
  - `plan_name`
  - `score`
  - `status`
  - `cached`

## Core Stages

1. `MappingCacheReaderNode`
   Looks for an existing mapping in `plan_mappings`.
2. `QueryAugmentorNode`
   Produces a richer retrieval query from the raw plan input.
3. `CARRetrieverNode`
   Queries `plan_corpus` with hybrid search logic.
4. `MappingEvaluatorNode`
   Chooses the best candidate and scores confidence.
5. `MappingCacheWriterNode`
   Stores successful results back into `plan_mappings`.

## Diagram

```mermaid
flowchart TD
    A[raw_plan_name payer_number_id insurance_type_code]
    B[MappingCacheReaderNode]
    C{Cache hit?}
    D[QueryAugmentorNode]
    E[CARRetrieverNode<br/>search plan_corpus]
    F[MappingEvaluatorNode]
    G[MappingCacheWriterNode]
    H[MappingResult]

    A --> B
    B --> C
    C -->|yes| H
    C -->|no| D
    C -->|no raw miss| E
    C -->|no raw miss| F
    D --> E
    E --> F
    F --> G
    G --> H
```

## Relationship to Other Pipelines

Plan mapping depends on the corpus built by `BuildCorpusPipeline`, and its
output feeds `MasterSchemaProcessor` through the plan-mapping bridge.

```mermaid
flowchart LR
    BC[Build Corpus]
    PM[Plan Mapping]
    MS[Master Schema]

    BC -->|plan_corpus index| PM
    PM -->|MappingResult| MS
```

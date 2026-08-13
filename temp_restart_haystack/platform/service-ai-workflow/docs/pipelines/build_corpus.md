# Build Corpus Pipeline

`BuildCorpusPipeline` fetches raw plan data, augments it with LLM-generated
metadata, and writes the result into the `plan_corpus` Elasticsearch index.
That corpus becomes the primary retrieval surface for plan mapping.

## Purpose

- turn raw PolicyBot plan records into searchable semantic documents
- enrich each plan with description, keywords, and category metadata
- batch writes to Elasticsearch so indexing progresses incrementally

## Inputs

- `fetch_limit`
- `recreate_index`

## Outputs

- `IndexingResult`
  - `indexed_count`
  - `failed_count`
  - `status`

## Core Stages

1. `PlanFetcherNode`
   Pulls raw plan records from the upstream source.
2. `AugmentAndIndexNode`
   Runs bounded-concurrency LLM augmentation and periodically flushes completed
   documents into `plan_corpus`.

## Operational Characteristics

- LLM calls are concurrency-limited.
- Elasticsearch writes are batched.
- The pipeline can recreate the target index before writing.
- Failures degrade into partial results instead of blocking all indexing.

## Diagram

```mermaid
flowchart TD
    A[run fetch_limit recreate_index]
    B[PlanFetcherNode]
    C[AugmentAndIndexNode]
    D[LLM augmentation<br/>bounded concurrency]
    E[Bulk index to plan_corpus]
    F[IndexingResult]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
```

## Relationship to Other Pipelines

This pipeline is upstream of plan mapping.

```mermaid
flowchart LR
    BC[Build Corpus]
    PC[(plan_corpus index)]
    PM[Plan Mapping]

    BC --> PC
    PC --> PM
```

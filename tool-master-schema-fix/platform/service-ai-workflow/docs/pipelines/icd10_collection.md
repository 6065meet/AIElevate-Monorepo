# ICD-10 Collection Pipeline

`ICD10CollectionPipeline` is the workflow service's ICD-10 reference-data build.
It downloads the authoritative ICD-10-CM fiscal-year release, parses the
tabular data, derives deterministic coding rules, and indexes the result into
the workflow data service.

This is an operational indexing pipeline, not a per-claim workflow. Its job is
to keep the ICD-10 reference corpus ready for downstream claim-analysis
consumers.

## Purpose

- build fiscal-year ICD-10 code, note, and rule corpus documents ahead of claim runtime
- give workflow-owned operations and observability around ICD-10 indexing
- keep a stable active fiscal-year corpus available while rebuilds are in flight

## Inputs

- `fiscal_year`
- `force_refresh`

## Outputs

- `ICD10CollectionResult`
  - `fiscal_year`
  - `success`
  - `error_message`

## Core Stages

1. `AcquireReleaseComponent`
   Downloads the requested ICD-10-CM fiscal-year release and extracts only the
   tabular XML artifact.
2. `BuildIcd10CorpusComponent`
   Streams the tabular XML, derives deterministic rules with bounded in-memory
   state, writes batched updates through the data service client, records run
   metadata, and promotes the completed run to active status.

## Operational Characteristics

- Runs as a long-lived background job from the workflow API.
- A Redis TTL lock prevents overlapping runs.
- Writes into stable indices:
  - `icd10_codes`
  - `icd10_notes`
  - `icd10_rules`
- Stages each build as a run-scoped inactive corpus, then promotes it to active
  only after a full successful write.
- Tracks operational lifecycle in `icd10_corpus_metadata`.
- Stores `fiscal_year`, `run_id`, and `is_active` on every corpus document so
  downstream readers can safely query the active fiscal-year corpus while a new
  run is in flight.
- Uses run-scoped document IDs so an in-progress rebuild never overwrites the
  currently active fiscal-year corpus.
- Stores downloaded release artifacts under the runtime working directory’s
  `data/icd10/<fiscal_year>` path by default.
- Uses `CDC_RELEASE_URL` from application configuration to resolve the upstream
  CDC release directory.

## Storage Contract

The workflow service owns four Elasticsearch indices for this pipeline:

- `icd10_codes`
- `icd10_notes`
- `icd10_rules`
- `icd10_corpus_metadata`

The first three hold the active and inactive run-scoped corpus documents. The
metadata index is operational only and tracks build lifecycle state such as:

- `IN_PROGRESS`
- `COMPLETE`
- `ERROR`
- `STALE`

### Active corpus reads

Future consumers should read the corpus by:

- `fiscal_year`
- `is_active = true`

They should not assume stable document `_id` values across rebuilds, because
each run writes a new run-scoped document set before promotion.

## Prerequisite Role

`ICD10CollectionPipeline` is now treated the same way `BuildCorpusPipeline` is
treated operationally:

- `service-ai-executor` triggers it ahead of denied-claims remediation dispatch
- `service-ai-workflow` owns locking, run tracking, and readiness checks
- the future ICD-10 consumer will use a fiscal-year-aware readiness gate before
  entering claim-time analysis

## Diagram

```mermaid
flowchart TD
    A[run fiscal_year force_refresh]
    B[Acquire release]
    C[Build ICD-10 corpus]
    F[ICD10CollectionResult]

    A --> B
    B --> C
    C --> F
```

## Relationship to Other Pipelines

This pipeline is upstream reference-data infrastructure for future claim-time
ICD-10 analysis. It is registered in the workflow service today, but it is not
yet consumed by `process_single_claim` or `process_single_claim_enhanced`.

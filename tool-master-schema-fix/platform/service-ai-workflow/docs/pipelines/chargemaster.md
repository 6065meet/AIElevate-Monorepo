# Chargemaster Pipeline

The chargemaster workflow converts uploaded CSV files into structured standard
charge documents and writes them to the target index. It is split into a
Haystack graph for extraction/validation and a factory for file lifecycle and
batch execution.

## Purpose

- read chargemaster CSV rows safely
- convert them into structured charge entities
- validate schema correctness
- retry on validation or write errors
- persist charges and update contract processing status

## Inputs

Factory-level inputs:
- `csv_file_path`
- `contract_id`
- `payer_id`
- `payer_name`
- `batch_size`

## Outputs

- persisted standard charge documents
- contract status transitions
  - `processing`
  - `draft` or `processing_error`

## Internal Flow

The workflow has two layers:

1. `ChargemasterPipelineFactory`
   - validates the file path
   - opens CSV rows lazily
   - maps rows into Haystack documents
   - batches execution
   - updates contract status
   - deletes the source file if configured

2. `ChargemasterPipeline`
   - cleans documents
   - builds prompts
   - calls the LLM
   - validates JSON schema
   - converts to Pydantic models
   - writes standard charges

## Diagram

```mermaid
flowchart TD
    A[CSV file contract_id payer_id payer_name]
    B[ChargemasterPipelineFactory]
    C[verify file + open CSV]
    D[row_to_document mapping]
    E[batch rows]
    F[ChargemasterPipeline]
    G[DocumentCleaner]
    H[Prompt builders + BranchJoiner]
    I[RetryableChatGenerator]
    J[JsonSchemaValidator]
    K[JsonToPydanticModel]
    L[StandardChargeWriter]
    M[contract status update]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G --> H --> I --> J --> K --> L
    B --> M
```

## Relationship to Other Pipelines

This workflow is operationally separate from the claim-remediation pipelines.
It shares infrastructure patterns, but not claim-processing state or outputs.

```mermaid
flowchart LR
    CM[Chargemaster]
    CR[Claim remediation pipelines]

    CM -. separate workflow boundary .- CR
```

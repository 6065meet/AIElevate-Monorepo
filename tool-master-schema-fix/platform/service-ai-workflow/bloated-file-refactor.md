# Bloated Pipeline File Refactor Plan

This document identifies the pipeline-layer Python files over 500 lines and
defines a concrete refactor target for each one.

The goal is not to redesign workflow behavior. The goal is to separate concerns,
make files easier to navigate, and reduce the risk of incidental breakage when
changing one part of a workflow.

## Refactor Principles

- Keep public import surfaces stable while internal modules move.
- Split by reason to change, not by arbitrary line count.
- Prefer thin orchestration files and narrow helper modules.
- Move repeated domain logic into local package helpers, not global shared trees.
- Preserve behavior first; cleanups to naming and test layout can follow.

## 1. `app/pipelines/master_schema/formatters.py`

Current size: about 1890 lines

### Why it needs refactoring

This file currently mixes:
- scalar utility helpers
- remittance normalization
- claim loop mapping
- diagnosis extraction and enrichment
- clinical formatter nodes
- 837 reconstruction helpers
- assembly/output formatting

It has far too many unrelated reasons to change. A fix to diagnosis formatting
should not require editing the same module that builds 837 text output.

### Target structure

Create a `formatters/` package under `app/pipelines/master_schema/`:

```text
master_schema/
  formatters/
    __init__.py
    utils.py
    remittance.py
    claim_mapping.py
    diagnosis.py
    clinical.py
    x837.py
    assembly.py
    output.py
```

### Planned extraction

Move into `utils.py`:
- `safe_float`
- `safe_str`
- `safe_int_str`
- `safe_str_or_empty`

Move into `remittance.py`:
- `format_trans_detail`
- `format_claim_trans_adjustments`
- `parse_rarcs`
- `unify_835_lines`
- `combine_claim_and_remittance`

Move into `diagnosis.py`:
- `extract_diagnosis_codes`
- `DiagnosisCodeExtractorNode`
- `DiagnosisCodeEnricherNode`

Move into `claim_mapping.py`:
- `extract_claim_notes`
- `map_claim_sections`
- `map_loop2000b`
- `map_loop2400`
- `ClaimFormatterNode`
- `EncounterTimestampFormatterNode`

Move into `clinical.py`:
- `PhysicalExamFormatterNode`
- `DAPFormatterNode`
- `OrdersFormatterNode`
- `HOPIFormatterNode`
- `FrontendEncounterFormatterNode`
- `_normalize_priority`

Move into `x837.py`:
- `_format_claim_id`
- `_format_number`
- `_format_diagnosis_codes`
- `_format_extra_narrative`
- `_format_referring_provider`
- `_format_rendering_provider`
- `_format_provider_specialty`
- `_format_provider_tax_id`
- `_format_service_facility`
- `_format_facility_address`
- `_format_facility_number`
- `_format_billing_provider_segment`
- `_create_claim_header`
- `_generate_claim_header_from_json`
- `_format_modifier`
- `_format_diag_pointers`
- `_format_drug_segments`
- `_create_service_line`
- `_create_all_service_lines`
- `_format_subscriber_segment`
- `X837ReconstructorNode`

Move into `assembly.py`:
- `MasterSchemaAssemblerNode`

Move into `output.py`:
- `OutputFormatterNode`

### Final ownership

`formatters/__init__.py` should re-export the existing public nodes/functions so
tests and callers can move gradually.

### Validation after refactor

- Run master schema formatter tests.
- Run master schema pipeline tests.
- Run denied-claims tests that consume master schema output.

## 2. `app/pipelines/master_schema/gateways.py`

Current size: about 1147 lines

### Why it needs refactoring

This file is effectively a dump of every retrieval node for the pipeline:
- encounter data
- transaction details
- adjustments
- claim loops
- diagnosis
- multiple clinical sections
- frontend encounter
- ES push

The nodes are individually reasonable, but grouping them all in one file hides
the pipeline’s data boundaries.

### Target structure

Create a `gateways/` package under `app/pipelines/master_schema/`:

```text
master_schema/
  gateways/
    __init__.py
    encounter.py
    remittance.py
    loops.py
    diagnosis.py
    clinical.py
    frontend.py
    output.py
    normalization.py
```

### Planned extraction

Move into `encounter.py`:
- `EncounterRetrieverNode`

Move into `remittance.py`:
- `TransDetailRetrieverNode`
- `AdjustmentsRetrieverNode`

Move into `loops.py`:
- `Loop2300And2000ARetrieverNode`
- `Loop2000BRetrieverNode`
- `Loop2400RetrieverNode`

Move into `diagnosis.py`:
- `DiagnosisCodeRetrieverNode`

Move into `clinical.py`:
- `EncounterTimestampRetrieverNode`
- `PhysicalExamRetrieverNode`
- `DAPRetrieverNode`
- `OrdersRetrieverNode`
- `HOPIRetrieverNode`

Move into `frontend.py`:
- `FrontendEncounterRetrieverNode`

Move into `normalization.py`:
- `normalize_nulls_to_empty_strings`

Move into `output.py`:
- `ElasticsearchPusherNode`

### Additional cleanup goals

- Extract repeated SQL execution patterns into small local helper functions.
- Standardize constructor signatures across retrievers where possible.
- Keep SQL text near the owning retriever instead of building large helper blobs.

### Validation after refactor

- Run master schema gateway tests.
- Run master schema processor tests.
- Run build paths that depend on pushed master schema output.

## 3. `app/pipelines/denied_claims_remediation/processors/unified_claim_processor.py`

Current size: about 712 lines

### Why it needs refactoring

This file still mixes:
- validation
- timing/delay policy
- aggregation
- gate logic
- pipeline construction
- single-claim component construction
- public processor implementation

It is the same structural problem previously identified during the denied-claims
cleanup, just in one remaining hot spot.

### Target structure

Create a richer `processors/` package:

```text
denied_claims_remediation/
  processors/
    __init__.py
    processor.py
    pipeline_builder.py
    gates.py
    validation.py
    delays.py
    aggregators.py
```

### Planned extraction

Move into `validation.py`:
- `MasterSchemaResultValidator`

Move into `delays.py`:
- `ElasticsearchIndexingDelay`

Move into `aggregators.py`:
- `ClaimProcessingResultAggregator`

Move into `gates.py`:
- `ShouldProceedGate`

Move into `pipeline_builder.py`:
- `_build_unified_claim_pipeline`
- `_build_single_claim_component`

Move into `processor.py`:
- `UnifiedClaimProcessor`

### Additional cleanup goals

- Remove local coupling between builder functions and processor runtime state.
- Keep Haystack assembly isolated from domain-specific result interpretation.
- Make aggregator and validation logic independently testable.

### Validation after refactor

- Run denied-claims unified processor tests.
- Run denied-claims pipeline tests.
- Run API tests for unified claim processing endpoints.

## 4. `app/pipelines/master_schema/processors/master_schema.py`

Current size: about 546 lines

### Why it needs refactoring

This file only exposes `MasterSchemaProcessor`, but the single class is likely
doing too much internally:
- component wiring assumptions
- run orchestration
- stage result shaping
- pipeline output packaging

A single-class file this large is usually hiding multiple internal subsystems.

### Target structure

Either keep a single public class with helper modules, or split the class:

```text
master_schema/
  processors/
    __init__.py
    processor.py
    assembly.py
    execution.py
    results.py
```

### Planned extraction

Move into `assembly.py`:
- pipeline/component construction helpers
- component naming/wiring constants

Move into `execution.py`:
- orchestration methods that coordinate retrieval/formatting/persistence

Move into `results.py`:
- final payload shaping
- response normalization
- intermediate result merge helpers

Keep in `processor.py`:
- `MasterSchemaProcessor` public entrypoint only

### Additional cleanup goals

- Make the processor read like a coordinator, not a full implementation dump.
- Reduce the amount of state carried on `self`.
- Pull stage-specific private helpers into the file that owns the stage.

### Validation after refactor

- Run master schema processor tests.
- Run master schema pipeline tests.
- Run denied-claims tests that invoke the processor.

## 5. `app/pipelines/process_single_claim/processors/clinical_evidence_analyzers.py`

Current size: about 524 lines

### Why it needs refactoring

This file contains four separate analyzer nodes plus shared denial helpers:
- `HopiAgentNode`
- `PhysicalExamAgentNode`
- `DapAgentNode`
- `OrdersAgentNode`

That is a cleaner kind of bloat than `master_schema`, but it is still too much
for one file. Each analyzer has its own prompt dependency and execution logic.

### Target structure

Create a `clinical/` package for the legacy single-claim pipeline:

```text
process_single_claim/
  processors/
    clinical/
      __init__.py
      helpers.py
      hopi.py
      physical_exam.py
      dap.py
      orders.py
```

### Planned extraction

Move into `helpers.py`:
- `_serialize_denied_lines`
- `_extract_denial_field`

Move into `hopi.py`:
- `HopiAgentNode`

Move into `physical_exam.py`:
- `PhysicalExamAgentNode`

Move into `dap.py`:
- `DapAgentNode`

Move into `orders.py`:
- `OrdersAgentNode`

Update the orchestrator in
`app/pipelines/process_single_claim/processors/clinical_evidence_orchestrator.py`
to import from the new package modules.

### Additional cleanup goals

- Standardize node method layout across analyzers.
- Keep shared prompt formatting in helpers if duplication exists.
- Preserve analyzer-specific prompts in the legacy prompt package for now.

### Validation after refactor

- Run clinical evidence analyzer tests.
- Run clinical evidence orchestrator tests.
- Run legacy single-claim pipeline tests.

## 6. `app/pipelines/chargemaster/pipeline.py`

Current size: about 519 lines

### Why it needs refactoring

This file is less chaotic than the others, but it still bundles:
- the Haystack pipeline class
- the batch-processing factory
- file lifecycle logic
- contract status updates
- CSV row/document mapping
- patch-surface/runtime indirection helpers

This file is a good candidate for cleanup once the higher-priority files are
done.

### Target structure

Create a more explicit package layout:

```text
chargemaster/
  __init__.py
  pipeline.py
  factory.py
  mapping.py
  status.py
  runtime.py
  prompts.py
```

### Planned extraction

Keep in `pipeline.py`:
- `ChargemasterPipeline`
- graph/component wiring only

Move into `factory.py`:
- `ChargemasterPipelineFactory`

Move into `mapping.py`:
- `row_to_document`
- `map_rows_to_document`

Move into `status.py`:
- `update_contract_status`
- status patch construction helpers

Move into `runtime.py`:
- `_package_api`
- file verification/deletion indirection if still needed
- patchable helper accessors

### Additional cleanup goals

- Reduce coupling between batch processing and pipeline graph construction.
- Make tests patch smaller, more direct seams instead of broad package objects.
- Keep file cleanup and status update logic outside the core pipeline graph.

### Validation after refactor

- Run chargemaster pipeline tests.
- Run API tests for chargemaster endpoint behavior.
- Re-check batching and failure-path tests for hangs/regressions.

## Recommended Execution Order

1. `master_schema/formatters.py`
2. `master_schema/gateways.py`
3. `denied_claims_remediation/processors/unified_claim_processor.py`
4. `master_schema/processors/master_schema.py`
5. `process_single_claim/processors/clinical_evidence_analyzers.py`
6. `chargemaster/pipeline.py`

## Suggested Review Strategy

For each file:

1. Extract helpers and internal submodules with no behavior change.
2. Re-export public nodes/classes from package `__init__.py` where useful.
3. Update imports and tests to canonical locations.
4. Run the smallest relevant test slice immediately.
5. Only remove transitional exports after downstream imports are updated.

This keeps each refactor reviewable and prevents another round of large
compatibility-layer cleanup afterward.

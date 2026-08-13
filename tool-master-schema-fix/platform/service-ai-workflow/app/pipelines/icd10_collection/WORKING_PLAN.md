# ICD-10 Collection Implementation Plan

This document is the working implementation plan for the ICD-10 collection
rewrite in `service-ai-workflow`.

The design decisions below are now fixed for this phase:

- use three stable indices
  - `icd10_codes`
  - `icd10_notes`
  - `icd10_rules`
- keep the outer pipeline in Haystack
- include `fiscal_year` on every document
- acquire only the tabular XML from CDC
- parse with a memory-sensitive streaming XML approach
- use a hybrid processing model
  - stream XML parsing
  - keep bounded in-memory accumulators for derivation
  - bulk-write in batches through `DataServiceClient`
- keep implementation files under 500 lines by splitting internal services into
  smaller modules

This document is intentionally narrowed to the scope we are actually planning to
build next.

## Goals

1. download only the tabular XML needed for corpus construction
2. parse the XML with low memory overhead
3. derive a service-owned, consumer-friendly runtime contract
4. write codes, notes, and rules in batches through the data service
5. move index mappings into `service-ai-data`
6. satisfy the Haystack architecture requirement without letting Haystack force
   full in-memory materialization between phases

## Final Storage Design

We will store the corpus in three stable indices:

- `icd10_codes`
- `icd10_notes`
- `icd10_rules`

Every document will include `fiscal_year`.

### Why this is the chosen design

- it matches downstream usage cleanly
- it preserves separation of concerns between:
  - code existence and hierarchy
  - instructional note text
  - derived runtime rules
- it fits `service-ai-data` bootstrap much better than fiscal-year-specific
  index names
- it avoids alias and template complexity

## Processing Model

We will use a hybrid model.

### What hybrid means here

- acquisition is file-based
- parsing is streaming and single-pass over the XML
- derivation uses bounded in-memory structures, not full-corpus materialization
- writing happens in batched bulk updates

### What will not happen

- no full XML tree in memory
- no full corpus lists of all codes, notes, and rules in memory at once
- no staged NDJSON or chunk files unless we discover a concrete need later
- no runtime index creation from the workflow service

## Haystack Architecture

We are constrained to keep this pipeline in the Haystack architecture.

The implementation should therefore treat Haystack as the orchestration shell,
not as the place where parsing, derivation, and batch writing are decomposed
into fine-grained materializing nodes.

### Required Haystack approach

Use a shallow Haystack graph with coarse-grained components.

Recommended Haystack shape:

1. `AcquireReleaseComponent`
2. `BuildIcd10CorpusComponent`

Optional third node only if needed for clarity:

3. `FinalizeIcd10BuildComponent`

### Why this is the right compromise

- leadership gets a Haystack pipeline
- tracing and execution visibility remain intact
- the actual ETL loop stays inside one component where we can control memory
- we avoid Haystack contracts that force `list[...]` outputs for the entire
  corpus

### What we should not do

Do not keep or reintroduce a fine-grained Haystack graph shaped like:

- `parse -> derive -> index`

with materialized outputs such as:

- `codes`
- `notes`
- `rules`

That would work directly against the memory and optimization goals.

## Acquisition

### Required behavior

- fetch the CDC fiscal-year directory listing
- resolve the ZIP containing the tabular release
- stream the ZIP once
- extract only the tabular XML member
- persist only the XML locally

### Expected filename

The target member name pattern is:

- `icd10cm-tabular-<year>.xml`

The acquisition layer should tolerate path prefixes inside the ZIP as long as
the basename matches the expected pattern.

### Local artifact layout

Local storage root remains:

- `settings.ICD10_STORAGE_PATH`

Per-year working directory remains:

- `data/icd10/<fiscal_year>/`

Expected local file after acquisition:

- `data/icd10/<fiscal_year>/icd10cm-tabular-<fiscal_year>.xml`

### Implementation details

File:
- [acquire_release.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/icd10_collection/gateways/acquire_release.py)

Changes:
- keep `httpx.AsyncClient`
- replace full ZIP extraction with selective member extraction
- stream response into a bounded spool file or in-memory temporary file
- open the ZIP with `zipfile.ZipFile`
- locate the matching XML member by basename
- copy only that member to the local fiscal-year directory
- delete the temporary ZIP artifact after extraction

### Acceptance criteria

- only the target XML is written to disk
- `force_refresh=False` reuses an existing XML file
- failures clearly distinguish:
  - listing resolution failure
  - missing tabular XML member
  - download failure
  - extraction failure

## Parsing

### Library

Use `lxml.etree`.

### Parsing strategy

Use `lxml.etree.iterparse` over the tabular XML.

We want a streaming parser that:

- walks chapter/section/diag structures
- extracts code records
- extracts instructional notes
- clears processed XML elements immediately

### Parser responsibilities

- normalize code records
- normalize note records
- preserve hierarchy context
- avoid derivation logic beyond direct structural extraction

### Code document fields

Each code record should contain:

- `code`
- `code_normalized`
- `short_desc`
- `long_desc`
- `chapter`
- `chapter_range`
- `category3`
- `parent_code`
- `is_billable`
- `is_header`
- `fiscal_year`
- `effective_start`
- `effective_end`

### Note document fields

Each note record should contain:

- `note_id`
- `note_type`
- `anchor_code`
- `anchor_code_normalized`
- `applies_to`
- `targets`
- `note_text`
- `fiscal_year`

### Target parsing details

For note targets, we should normalize both exact codes and ranges.

Each parsed target should support:

- `code`
- `code_normalized`
- `range_start`
- `range_start_normalized`
- `range_end`
- `range_end_normalized`

### Memory-sensitive implementation details

File:
- [tabular_parser.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/icd10_collection/processors/tabular_parser.py)

Implementation approach:

- maintain a small context stack for:
  - current chapter
  - current chapter range
  - current parent code
- parse on `end` events so child content is available
- emit normalized records into bounded buffers
- clear the current element after extraction
- prune previous siblings where appropriate to keep memory flat

### Output contract

The parser should not be a top-level Haystack node returning one giant `codes`
list and one giant `notes` list.

Instead, parsing should be an internal service used by the corpus-building
component.

Recommended internal shape:

- a streaming reader that yields normalized parse records or bounded batches
- no Haystack-facing full-corpus parse output

## Derivation

### Objective

Derivation must produce a stable runtime contract that fixes the earlier
collector/consumer mismatches.

### Naming rules

Use these field names consistently:

- `fiscal_year`
- `code_normalized`
- `is_billable`
- `requires_7th_character`

Do not reintroduce:

- `fy`
- `billable`
- `requires_7th`
- `requires_7th_char`

### Rule families

This implementation will derive:

1. `requires_7th_character`
2. `exclusion`
3. `sequencing`

We are not committing `specificity_hint` into this implementation scope yet.

### Rule document fields

Each rule record should contain the subset relevant to its rule type, drawn from
this normalized shape:

- `rule_id`
- `rule_type`
- `fiscal_year`
- `category3`
- `anchor_code`
- `anchor_code_normalized`
- `target_code`
- `target_code_normalized`
- `target_range_start`
- `target_range_start_normalized`
- `target_range_end`
- `target_range_end_normalized`
- `note_id`
- `note_type`
- `requires_7th_character`
- `requires_placeholder_x`
- `min_base_characters_before_7th`
- `severity`

### Deterministic derivation rules

#### 7th-character rules

Derive 7th-character rules from structured XML definitions, not from code length
heuristics.

Required behavior:

- parse `sevenChrNote` and `sevenChrDef` directly from the tabular XML
- preserve the full anchor where the definition is attached
  - examples: `S00`, `E08.32`, `O33.3`
- preserve the allowed extension characters from the XML
- compute placeholder-`X` requirements from anchor structure only where that
  inference is mechanically defensible
- do not collapse distinct anchor-level definitions into one `category3` rule
  when the XML distinguishes them

Selected storage shape:

- keep `category3` for broad filtering
- keep `anchor_code` / `anchor_code_normalized` as the real runtime key
- keep `allowed_7th_characters`
- keep `note_id` and `note_type="sevenChrNote"` for explainability
- add explicit placeholder / extension semantics so the consumer does not need
  to re-infer them from partial fields
  - `placeholder_strategy`
  - `base_length_before_7th`
  - `anchor_depth`
  - `rule_scope`
  - `extension_definitions`

Selected consumer behavior:

- future claim-time analysis should first locate 7th-character rules by
  exact `anchor_code_normalized` prefix match
- `category3` should only be used as a coarse narrowing field, not as the final
  semantic key
- the consumer should validate:
  - whether a 7th character is required
  - whether placeholder `X` is needed to reach 7 characters
  - whether the submitted 7th character is one of the allowed extensions when
    the XML defines them

### Placeholder-`X` hardening: next collector phase

We reviewed both the service-owned collector and the original DS
`version_sprint5` analyzer. The DS intent is correct: placeholder `X` is part
of the same 7th-character rule family and should be enforced when the tabular
XML requires a 7th character but the base code is too short to place that
extension in position 7.

What is not sufficient today is the collector contract. The current collector
already parses `sevenChrDef`, but the placeholder decision is still too coarse:

- current derivation effectively treats placeholder behavior as
  `len(anchor_code_normalized) < 6`
- that is a lossy approximation
- it does not make the runtime rule self-explanatory
- it leaves too much inference for the consumer

Selected approach for the next phase:

- keep this as a collector-first change
- harden the rule corpus before reintroducing placeholder-`X` enforcement in
  the claim-time consumer
- preserve backward-compatible fields already in use by the current consumer
- add explicit fields that describe how 7th-character rules work at runtime

#### New rule-contract fields

For `requires_7th_character` rules, add:

- `seven_character_mode`
  - expected initial value: `required`
- `placeholder_strategy`
  - `pad_to_six_before_seventh`
  - `none`
- `base_length_before_7th`
  - integer
- `anchor_depth`
  - integer length of `anchor_code_normalized`
- `rule_scope`
  - expected initial value: `anchor_prefix`
- `extension_definitions`
  - structured list of:
    - `char`
    - `description`

Keep these existing fields for compatibility:

- `requires_7th_character`
- `requires_placeholder_x`
- `min_base_characters_before_7th`
- `allowed_7th_characters`

#### XML parsing changes

Update the collector parser to preserve more of the real tabular structure:

- parse `<sevenChrDef>` extension descriptions, not just the `char` attribute
- retain one structured seven-character definition per XML anchor
- keep the associated `sevenChrNote` text and `note_id`
- preserve the actual anchor where the rule is defined
  - examples:
    - category-level
    - subcategory-level
    - deeper anchor-level definitions

#### Derivation changes

Replace the coarse placeholder heuristic with anchor-scoped derivation:

- if a `sevenChrDef` exists, derive `requires_7th_character=True`
- derive `allowed_7th_characters` directly from the parsed XML
- derive `placeholder_strategy`
  - `pad_to_six_before_seventh` when the anchor family requires padding to place
    the extension in position 7
  - `none` otherwise
- derive `base_length_before_7th`
  - initial value remains `6`
- emit rules keyed by the real `anchor_code_normalized`
- continue stamping `category3` for coarse filtering only

#### State-model changes

Current bounded state is category-centric. For placeholder-`X`, that is too
lossy. Move to anchor-scoped 7th-character state:

- authoritative derivation key: `anchor_code_normalized`
- keep `category3` as a secondary lookup field
- do not flatten distinct XML anchors into one semantic rule unless the source
  actually does so

#### Consumer follow-on phase

Do not reintroduce hard placeholder-`X` validation in the claim analyzer until
the collector emits the stronger contract above.

Once this collector phase lands, the consumer phase should:

1. fetch `requires_7th_character` rules narrowed by `category3`
2. select the most specific matching `anchor_code_normalized`
3. validate:
   - missing 7th character
   - missing placeholder `X` when `placeholder_strategy` requires padding
   - invalid 7th character when the extension is present but not allowed
4. keep correction synthesis separate from deterministic validation

This sequencing is intentional:

- collector first: improve data contract
- consumer second: enforce the richer rule deterministically

That keeps platform-owned claim-time behavior aligned to service-owned corpus
data instead of prompt or heuristic inference.

#### Exclusion rules

Derive one normalized exclusion rule per note target from:

- `excludes1`
- `excludes2`

Required behavior:

- preserve note linkage via `note_id`
- normalize exact targets and ranges
- set `severity`
  - `hard` for `excludes1`
  - `soft` for `excludes2`

#### Sequencing rules

Derive one normalized sequencing rule per target from:

- `codeFirst`
- `useAdditionalCode`
- `codeAlso`

Required behavior:

- preserve note linkage
- normalize exact targets and ranges
- keep `note_type` explicit rather than collapsing away the distinction

### Hybrid derivation approach

File:
- [rule_deriver.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/icd10_collection/processors/rule_deriver.py)

Implementation approach:

- maintain bounded accumulators for:
  - current code batch
  - current note batch
  - category-level 7th-character state
- derive note-backed rules directly from note batches
- derive 7th-character rules from compact category state, not the full code list

This is the main reason hybrid is a good fit:

- parsing can stay streaming
- derivation still gets the grouped state it needs
- memory is bounded by category summaries and batch buffers, not total corpus

## Pipeline Structure

### Public pipeline class

File:
- [pipeline.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/icd10_collection/pipeline.py)

This file should stay small and focused.

Responsibilities:

- build the Haystack pipeline
- wire coarse-grained components
- expose `run(fiscal_year, force_refresh)`
- normalize the final result

This file should not contain:

- XML parsing logic
- derivation logic
- bulk-write loops
- large helper functions

### Coarse-grained build component

Add a single internal Haystack component responsible for the core ETL loop.

Suggested name:

- `BuildIcd10CorpusComponent`

Responsibilities:

- open the acquired XML
- stream parsed records
- maintain bounded derivation state
- flush code, note, and rule batches
- return small summary metadata only

Suggested Haystack output:

- `success`
- `codes_written`
- `notes_written`
- `rules_written`
- `error_message`

The important part is that this node returns only summary metadata, not the
corpus itself.

## Run Orchestration

### Objective

The ICD-10 collection run is a prerequisite for denied-claims remediation, so
the pipeline needs explicit run visibility and safer write orchestration.

### Build-corpus patterns to adopt

The existing `build_corpus` pipeline provides useful operational patterns:

- a dedicated metadata index for build runs
- start / complete / stale run tracking
- step-level execution recording
- explicit start and end timestamps
- status transitions independent of the main corpus indices

We should adopt the same approach here, adapted for ICD-10 fiscal-year rebuilds.

### Selected run-metadata design

Add a new operational index:

- `icd10_corpus_metadata`

Each run document should include:

- `pipeline`: `icd10_collection`
- `fiscal_year`
- `status`
  - `IN_PROGRESS`
  - `COMPLETE`
  - `ERROR`
  - `STALE`
- `start_time`
- `end_time`
- `duration_seconds`
- `codes_written`
- `notes_written`
- `rules_written`
- `error_message`
- `run_id`

### Selected run lifecycle

At the start of a run:

- mark lingering `IN_PROGRESS` metadata docs for the same fiscal year as
  `STALE`
- write a new `IN_PROGRESS` metadata document

During the run:

- record execution steps through the existing execution recorder pattern
- log cumulative batch progress for each index family

At the end:

- update the metadata document to `COMPLETE` or `ERROR`
- record final counts and duration

### Selected write orchestration

We should not continue with direct delete-then-stream-write into the canonical
fiscal-year partition as the final design.

Selected approach:

1. write the new run into run-scoped documents first
2. only flip the fiscal-year-visible view after the run has completed
3. then remove superseded documents from prior successful runs for that fiscal
   year

To support that while still using stable indices, add these fields to every
document:

- `run_id`
- `is_active`

Selected semantics:

- new documents for a run are written with:
  - `run_id=<current_run_id>`
  - `is_active=false`
- after the full run succeeds:
  - bulk-update current fiscal-year active docs to `is_active=false`
  - bulk-update current run docs to `is_active=true`
- consumers should always query with:
  - `fiscal_year == <resolved_year>`
  - `is_active == true`

This gives us a commit boundary without introducing alias churn or year-specific
indices.

### Why this is the selected solution

- it matches the stable-index decision already made
- it keeps rebuilds observable and resumable
- it avoids serving partial data to downstream remediation
- it makes prerequisite readiness checkable by status rather than by index
  emptiness alone

## Consumer Alignment Plan

### Objective

The future denied-claims consumer should preserve the extra granularity we now
have instead of flattening it away at read time.

### Selected producer-side shape

Keep three indices, but preserve two levels of rule identity:

- broad grouping fields
  - `category3`
  - `rule_type`
- exact runtime anchor
  - `anchor_code`
  - `anchor_code_normalized`

For 7th-character rules specifically, keep:

- `anchor_code`
- `anchor_code_normalized`
- `allowed_7th_characters`
- `requires_placeholder_x`
- `min_base_characters_before_7th`
- `note_id`
- `note_type`
- `placeholder_strategy`
- `base_length_before_7th`
- `anchor_depth`
- `rule_scope`
- `extension_definitions`

### Selected consumer-side lookup strategy

When the future claim-time analyzer receives a submitted diagnosis code:

1. normalize the submitted code
2. derive candidate anchor prefixes from most specific to least specific
   - example for `E08.3211`:
     - `E083211`
     - `E08321`
     - `E0832`
     - `E083`
     - `E08`
3. query rules narrowed by:
   - `fiscal_year`
   - `is_active=true`
   - `rule_type`
   - `category3`
4. select the most specific matching `anchor_code_normalized`
5. validate against the exact anchor-level rule

This lets the consumer benefit from granular rules without forcing every query
to scan the full rule corpus.

### Selected consumer interpretation

For 7th-character validation, the future consumer should:

- prefer the most specific anchor-level rule
- use `allowed_7th_characters` when present to validate the extension
- use `requires_placeholder_x` and `min_base_characters_before_7th` to validate
  padding
- fall back to broader anchors only when no more specific rule exists

For exclusion and sequencing:

- continue using exact `target_code` / range fields
- use `anchor_code_normalized` rather than a generic category-only match when
  the rule is anchored below the category level

### Why this is the selected solution

- it preserves the XML’s granularity
- it avoids lossy category-level flattening
- it keeps runtime lookup tractable
- it gives the claims consumer a deterministic precedence rule

## Writing

### Objective

Write through `DataServiceClient` in bulk batches.

### Index ownership

Index creation and mappings belong to `service-ai-data` bootstrap.

`service-ai-workflow` should only:

- send bulk updates
- optionally remove existing documents for a fiscal year before rewriting

### Rewrite semantics

Since indices are stable, refresh for one fiscal year should replace only that
fiscal year's documents.

Selected final behavior:

- write new run-scoped inactive documents first
- promote them to `is_active=true` only after the run succeeds
- deactivate prior active documents for the same fiscal year
- remove superseded inactive documents for older runs as cleanup

Immediate implementation note:

- the current direct delete / rewrite approach should be treated as an interim
  implementation and replaced by the run-scoped activation model above

### Batch sizes

Add explicit settings for:

- `ICD10_CODES_BATCH_SIZE`
- `ICD10_NOTES_BATCH_SIZE`
- `ICD10_RULES_BATCH_SIZE`

Recommended initial defaults:

- `1000`
- `1000`
- `1000`

### Writer implementation details

File:
- [index_corpus.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/icd10_collection/gateways/index_corpus.py)

Required behavior:

- accept iterables or batch inputs, not full-corpus lists only
- bulk-write batches with `DataServiceClient.bulk_update_documents`
- treat write failures as fatal for the pipeline run
- log batch-level progress
  - index
  - fiscal year
  - batch size
  - cumulative written count

### Document IDs

Use deterministic IDs:

- codes: `<fiscal_year_prefix>-<code_normalized>`
- notes: `<fiscal_year_prefix>-<note_id>`
- rules: `<fiscal_year_prefix>-<rule_id>`

Where:

- `fiscal_year_prefix` is `F` plus the last two digits of the fiscal year
  - example: `F26`

This ensures multi-year coexistence within stable indices.

## File Organization

We want better structure and files under 500 lines.

That means the implementation should be split by responsibility, even if the
Haystack graph remains shallow.

### Target package shape

- `app/pipelines/icd10_collection/pipeline.py`
  Haystack wrapper and result normalization only.

- `app/pipelines/icd10_collection/gateways/acquire_release.py`
  CDC listing resolution and selective ZIP extraction.

- `app/pipelines/icd10_collection/gateways/index_corpus.py`
  Fiscal-year delete and batched `DataServiceClient` writes.

- `app/pipelines/icd10_collection/components/build_corpus.py`
  Coarse-grained Haystack component that owns the ETL loop.

- `app/pipelines/icd10_collection/parsing/tabular_stream.py`
  `lxml.etree.iterparse` logic and parse-event normalization.

- `app/pipelines/icd10_collection/parsing/notes.py`
  Note extraction and target normalization helpers.

- `app/pipelines/icd10_collection/derivation/rule_builder.py`
  Rule derivation coordinator and bounded state.

- `app/pipelines/icd10_collection/derivation/state.py`
  Small state models and category accumulators.

- `app/pipelines/icd10_collection/models.py`
  Shared document models only.

- `app/pipelines/icd10_collection/runtime.py`
  Small runtime structs such as batch counters or build summaries if needed.

### Organization rules

- no single file should exceed 500 lines
- parsing helpers should not live in the Haystack component file
- derivation helpers should not live in the writer file
- writer batching helpers should stay close to the writer
- the pipeline file should remain one of the smallest files in the package

## Mapping Work In `service-ai-data`

We need three new dynamic mapping files:

- `service-ai-data/app/resources/mappings/dynamic/icd10_codes.json`
- `service-ai-data/app/resources/mappings/dynamic/icd10_notes.json`
- `service-ai-data/app/resources/mappings/dynamic/icd10_rules.json`

### `icd10_codes` mapping fields

- `code`: keyword
- `code_normalized`: keyword
- `short_desc`: text
- `long_desc`: text
- `chapter`: keyword
- `chapter_range`: keyword
- `category3`: keyword
- `parent_code`: keyword
- `is_billable`: boolean
- `is_header`: boolean
- `fiscal_year`: keyword
- `effective_start`: date
- `effective_end`: date

### `icd10_notes` mapping fields

- `note_id`: keyword
- `note_type`: keyword
- `anchor_code`: keyword
- `anchor_code_normalized`: keyword
- `applies_to`: keyword
- `note_text`: text
- `fiscal_year`: keyword
- `targets`: nested

Nested `targets` fields:

- `code`: keyword
- `code_normalized`: keyword
- `range_start`: keyword
- `range_start_normalized`: keyword
- `range_end`: keyword
- `range_end_normalized`: keyword

### `icd10_rules` mapping fields

- `rule_id`: keyword
- `rule_type`: keyword
- `fiscal_year`: keyword
- `category3`: keyword
- `anchor_code`: keyword
- `anchor_code_normalized`: keyword
- `target_code`: keyword
- `target_code_normalized`: keyword
- `target_range_start`: keyword
- `target_range_start_normalized`: keyword
- `target_range_end`: keyword
- `target_range_end_normalized`: keyword
- `note_id`: keyword
- `note_type`: keyword
- `requires_7th_character`: boolean
- `requires_placeholder_x`: boolean
- `min_base_characters_before_7th`: integer
- `seven_character_mode`: keyword
- `placeholder_strategy`: keyword
- `base_length_before_7th`: integer
- `anchor_depth`: integer
- `rule_scope`: keyword
- `extension_definitions`: nested
- `severity`: keyword

Nested `extension_definitions` fields:

- `char`: keyword
- `description`: text

## File-Level Implementation Plan

### `service-ai-workflow`

- rewrite [acquire_release.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/icd10_collection/gateways/acquire_release.py)
  - selective ZIP extraction
  - XML-only persistence
- rewrite [index_corpus.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/icd10_collection/gateways/index_corpus.py)
  - fiscal-year-scoped delete-by-query
  - batch bulk updates
- add `components/build_corpus.py`
  - coarse-grained Haystack ETL component
- replace the current processor-centric internals with smaller parsing and
  derivation modules
  - `parsing/tabular_stream.py`
  - `parsing/notes.py`
  - `derivation/rule_builder.py`
  - `derivation/state.py`
- update [models.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/icd10_collection/models.py)
  - add normalized fields
  - align names to final contract
  - extend 7th-character rule fields for explicit placeholder semantics
- update [pipeline.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/icd10_collection/pipeline.py)
  - shallow Haystack graph only
  - no full-list intermediate outputs
- update [config.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/core/config.py)
  - add batch-size settings if approved during implementation
- retire or replace the current fine-grained modules if they no longer fit the
  new structure

### `service-ai-data`

- add `icd10_codes.json`
- add `icd10_notes.json`
- add `icd10_rules.json`
- update any bootstrap registration required for those mappings

## Test Plan

### Acquisition tests

- resolves the correct ZIP from the CDC listing
- writes only the tabular XML
- handles nested ZIP member paths
- reuses existing XML when `force_refresh=False`

### Parser tests

- parses the known sample XML correctly
- preserves parent-child hierarchy
- extracts chapter and chapter-range data
- extracts note targets as exact codes and ranges
- extracts structured `sevenChrDef` extension descriptions
- normalizes dotted and dotless fields correctly
- clears elements without losing downstream data

### Deriver tests

- derives `requires_7th_character` correctly
- derives anchor-scoped 7th-character rules rather than lossy category-only
  semantics
- derives placeholder strategy deterministically from the parsed anchor
- preserves allowed extension definitions from XML
- derives `exclusion` rules with correct severity
- derives `sequencing` rules with correct `note_type`
- normalizes target codes and ranges
- does not require the full corpus in memory

### Writer tests

- deletes only one fiscal year before rewrite
- writes codes, notes, and rules in batches
- does not issue empty bulk writes
- stops on write failure
- uses deterministic IDs

### Coverage target

- maintain `>90%` coverage on the ICD-10 collection code being rewritten

## Execution Order

1. add the three mapping files in `service-ai-data`
2. update workflow models to the final document shapes
3. rewrite acquisition to XML-only extraction
4. add the coarse-grained Haystack corpus-build component
5. move parsing into smaller streaming helper modules
6. move derivation into smaller bounded-state modules
7. rewrite the writer for fiscal-year delete and batched bulk update
8. update the pipeline orchestration to the shallow-Haystack hybrid flow
9. update tests
10. run focused coverage and repo lint

## Next Phase After This PR

This PR’s consumer changes intentionally stop short of hard placeholder-`X`
enforcement. That is by design.

Why the next phase is needed:

- DS intent clearly includes placeholder-`X` as part of 7th-character
  validation
- the current service-owned collector does not yet emit a rich enough contract
  to support that safely
- enforcing placeholder behavior in the consumer before the collector is
  hardened would put heuristic ICD-10 logic back into the workflow service

How the next phase will be done:

1. extend the collector contract and mappings as described above
2. rebuild the active ICD-10 corpus with anchor-scoped 7th-character rules
3. update the enhanced ICD-10 analyzer to consume the richer contract
4. introduce a distinct deterministic finding for missing placeholder `X`
5. add validation tests proving the consumer follows the corpus rather than
   deriving placeholder behavior on its own

This preserves the intended separation of concerns:

- DS / tabular parsing semantics live in the collector
- platform runtime enforcement lives in the consumer
- the consumer only enforces what the corpus explicitly tells it

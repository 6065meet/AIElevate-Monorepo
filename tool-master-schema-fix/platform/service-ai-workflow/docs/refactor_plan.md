**Execution Plan**

The goal is to make `app/pipelines/<pipeline_name>/` the unit of ownership and reduce `app/components` to reusable infrastructure. This plan is organized to keep imports stable, minimize churn per step, and avoid mixing structural moves with behavior changes.

## Target End State

Shared infrastructure stays here:
- [llm](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/llm)
- [gateways](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/gateways)
  Only generic adapters such as [data_service.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/gateways/data_service.py), [claim.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/gateways/claim.py), [claim_notes.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/gateways/claim_notes.py), [claim_processing.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/gateways/claim_processing.py), [chargemaster.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/gateways/chargemaster.py)
- [formatters](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/formatters)
  Only generic formatters such as [policy_enrichment.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/formatters/policy_enrichment.py) and [pydantic.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/formatters/pydantic.py)

Workflow-owned code moves under pipeline packages:
- `app/pipelines/build_corpus/`
- `app/pipelines/chargemaster/`
- `app/pipelines/denied_claims_remediation/`
- `app/pipelines/master_schema/`
- `app/pipelines/plan_mapping/`
- `app/pipelines/process_single_claim/`
- `app/pipelines/process_single_claim_enhanced/`

Recommended internal shape for each:
```text
pipeline_name/
  __init__.py
  pipeline.py
  factory.py
  prompts/
  gateways/
  processors/
  formatters/
  helpers.py
  results.py
```

Not every pipeline needs every subpackage, but that should be the default pattern.

## Global Migration Rules

1. No behavior changes during moves.
Imports, paths, and module boundaries change first. Logic changes only after relocation is complete.

2. Keep stable compatibility exports during each migration.
For each pipeline package:
- `__init__.py` should re-export the main public symbols
- old import sites should be updated incrementally
- temporary compatibility modules are acceptable during the migration, but should be removed at the end

3. Co-locate prompts with the processors that use them.
`app/components/prompts` should shrink steadily and eventually disappear except for truly shared prompt helpers, if any remain.

4. A gateway belongs in a pipeline if it contains workflow-specific query logic.
If it knows about:
- workflow-specific SQL
- workflow-specific index names
- workflow-specific fallback policy
- workflow-specific data interpretation
then it is not a shared gateway

5. Tests should move with the code.
Test layout should mirror the pipeline package layout where practical.

---

## Phase 1: Create Package Scaffolding

Create these package directories:
- [app/pipelines/plan_mapping](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/plan_mapping)
- [app/pipelines/master_schema](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/master_schema)
- [app/pipelines/process_single_claim](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim)
- [app/pipelines/process_single_claim_enhanced](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced)
- [app/pipelines/build_corpus](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/build_corpus)
- [app/pipelines/chargemaster](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/chargemaster)

Each gets:
- `__init__.py`
- `pipeline.py`
- `factory.py`
- empty `prompts/`, `gateways/`, `processors/`

Why first:
- creates the destination structure before code starts moving
- makes subsequent diffs mechanical instead of architectural

---

## Phase 2: Migrate `plan_mapping`

### Move prompts
Move:
- [plan_mapping.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts/plan_mapping.py)

To:
- `app/pipelines/plan_mapping/prompts.py` or `prompts/__init__.py`

### Move workflow-specific gateways
Move:
- [plan_mapping.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/gateways/plan_mapping.py)

To:
- `app/pipelines/plan_mapping/gateways.py`

Reason:
This file is not generic infrastructure. It knows:
- plan-mapping cache indexes
- hybrid retrieval logic
- mapping result semantics

### Move processors
Move:
- [mapping_evaluator.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/plan_mapping/mapping_evaluator.py)
- [query_augmentor.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/plan_mapping/query_augmentor.py)

To:
- `app/pipelines/plan_mapping/processors/`

### Normalize pipeline entry
Replace [plan_mapping.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/plan_mapping.py) with:
- `pipeline.py`
- `factory.py`
- `__init__.py` re-exports

### Tests
Move or update tests to reference:
- `app.pipelines.plan_mapping.*`

### Success criteria
- no `plan_mapping`-specific code remains under `app/components/processors/plan_mapping`
- no `plan_mapping` prompt remains in `app/components/prompts`
- no `plan_mapping` gateway remains in shared `app/components/gateways`

---

## Phase 3: Migrate `master_schema`

### Move gateways
Move:
- [master_schema.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/gateways/master_schema.py)
- [plan_mapping_bridge.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/gateways/plan_mapping_bridge.py)

To:
- `app/pipelines/master_schema/gateways.py`
or
- `gateways/sql.py`
- `gateways/bridges.py`

Reason:
These are master-schema stage adapters, not reusable gateway infrastructure.

### Move processors
Move:
- [master_schema.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/master_schema/master_schema.py)

To:
- `app/pipelines/master_schema/processors/master_schema.py`

### Move formatters
Move:
- [master_schema.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/formatters/master_schema.py)

To:
- `app/pipelines/master_schema/formatters.py`

Reason:
This formatter is almost certainly stage-specific, not generic.

### Create package entrypoints
Add:
- `pipeline.py`
- `factory.py`
- `__init__.py`

### Tests
Update tests to import from `app.pipelines.master_schema.*`

### Success criteria
- master-schema SQL retrieval and bridge behavior are fully colocated with the pipeline
- no master-schema-specific formatter or bridge remains in shared component trees

---

## Phase 4: Migrate Legacy `process_single_claim`

### Move prompts
Move these from [app/components/prompts](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts):
- [clinical_evidence.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts/clinical_evidence.py)
- [coverage_analysis_prompts.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts/coverage_analysis_prompts.py)
- [denial_synthesis.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts/denial_synthesis.py)
- [recommendation.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts/recommendation.py)
- [service_line.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts/service_line.py)

To:
- `app/pipelines/process_single_claim/prompts/`

Suggested split:
- `prompts/clinical.py`
- `prompts/coverage.py`
- `prompts/denial.py`
- `prompts/recommendation.py`
- `prompts/service_line.py`

### Move processors
Move all of:
- [claim_transform.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim/claim_transform.py)
- [clinical_evidence_analyzers.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim/clinical_evidence_analyzers.py)
- [clinical_evidence_orchestrator.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim/clinical_evidence_orchestrator.py)
- [code_validation.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim/code_validation.py)
- [coverage_analysis.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim/coverage_analysis.py)
- [denial_synthesizer.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim/denial_synthesizer.py)
- [frontend_transform.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim/frontend_transform.py)
- [kpi_calculator.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim/kpi_calculator.py)
- [process_single_claim.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim/process_single_claim.py)
- [recommendation_agents.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim/recommendation_agents.py)
- [service_line_agents.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim/service_line_agents.py)
- [service_line_orchestrator.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim/service_line_orchestrator.py)

To:
- `app/pipelines/process_single_claim/processors/`

Suggested internal grouping:
```text
processors/
  claim_transform.py
  denial.py
  coverage.py
  clinical/
  service_lines/
  recommendation/
  frontend.py
  kpi.py
```

### Package entry
Create:
- `pipeline.py`
- `factory.py`
- `__init__.py`

### Success criteria
- legacy single-claim becomes self-contained under `app/pipelines/process_single_claim`
- prompts and processors are colocated

---

## Phase 5: Move `process_single_claim_enhanced`

This one is already internally organized, so the move is mostly namespace correction.

### Move package
Move:
- [process_single_claim_enhanced](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim_enhanced)

To:
- `app/pipelines/process_single_claim_enhanced/`

### Reshape inside destination
Suggested mapping:
- current `pipeline.py` stays `pipeline.py`
- `clinical/`, `coverage/`, `service_lines/`, `tools/` can live under `processors/` if you want strict symmetry:
```text
process_single_claim_enhanced/
  __init__.py
  pipeline.py
  processors/
    clinical/
    coverage/
    service_lines/
    tools/
```

Or keep current package-internal layout if you want less churn:
```text
process_single_claim_enhanced/
  __init__.py
  pipeline.py
  clinical/
  coverage/
  service_lines/
  tools/
```

I would lean toward preserving the current internal layout and only moving the package root.

### Move prompts
Move enhanced prompts from [app/components/prompts](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts):
- [clinical_evidence_enhanced.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts/clinical_evidence_enhanced.py)
- [coverage_analysis_enhanced.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts/coverage_analysis_enhanced.py)
- [denial_synthesis_enhanced.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts/denial_synthesis_enhanced.py)
- [service_line_enhanced.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts/service_line_enhanced.py)

To:
- `app/pipelines/process_single_claim_enhanced/prompts/`

### Move workflow-specific supporting nodes if appropriate
Consider moving:
- [denial_synthesizer_enhanced.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim_enhanced/denial_synthesizer_enhanced.py)
- [downstream_contract_adapter.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim_enhanced/downstream_contract_adapter.py)
- [payer_policy_mapper_enhanced.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/process_single_claim_enhanced/payer_policy_mapper_enhanced.py)

These look workflow-owned, so they should live with the enhanced pipeline package.

### Success criteria
- no enhanced workflow code remains in `app/components/processors`
- enhanced prompts move out of shared prompt bucket

---

## Phase 6: Migrate `build_corpus`

Move:
- [build_corpus.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/gateways/build_corpus.py)
- [plan_fetcher.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/build_corpus/plan_fetcher.py)
- [build_corpus.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts/build_corpus.py)
- [build_corpus.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/build_corpus.py)

To:
- `app/pipelines/build_corpus/`

Suggested shape:
```text
build_corpus/
  __init__.py
  pipeline.py
  factory.py
  prompts.py
  gateways.py
  processors/
    plan_fetcher.py
```

---

## Phase 7: Normalize `chargemaster`

`chargemaster` is smaller, but for consistency:
- convert [chargemaster.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/chargemaster.py) into a package
- move [chargemaster.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/prompts/chargemaster.py) into the package
- keep shared chargemaster gateway in [chargemaster.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/gateways/chargemaster.py) if it is truly generic

---

## Phase 8: Finish `denied_claims_remediation`

This pipeline is mostly in the right place already.

Main follow-up:
- move [unified_claim_processor.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/processors/denied_claims_remediation/unified_claim_processor.py)

Preferred destination:
- `app/pipelines/denied_claims_remediation/processors/unified_claim_processor.py`

If it becomes truly shared with enhanced single-claim later, then extract it intentionally into a shared module. Right now it still reads as workflow-owned.

Also move any denied-claims-specific prompt or gateway logic still outside the package:
- [denied_claims.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/components/gateways/denied_claims.py) should likely become `app/pipelines/denied_claims_remediation/gateways.py`

---

## Phase 9: Cleanup Shared Trees

After migrations complete:

### Reduce `app/components/processors`
Target outcome:
- empty, or nearly empty
- only truly cross-pipeline primitives remain

### Reduce `app/components/prompts`
Target outcome:
- empty, or only prompt helpers shared across multiple pipelines

### Narrow `app/components/gateways`
Keep only:
- generic transport/client adapters
- generic data readers/writers
- generic shared business accessors

Remove anything pipeline-specific.

---

## Phase 10: Registry and Bootstrap Cleanup

Update:
- [__init__.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/__init__.py)
- [registry.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/registry.py)

Goals:
- imports are package-based and consistent
- each registered workflow has one canonical package
- no stale imports from old flat modules remain

Also ensure new package `factory.py` files register the pipelines consistently.

---

## Compatibility Strategy

During implementation, use this pattern for each pipeline:

1. Create destination package.
2. Move code and add re-exports in destination `__init__.py`.
3. Update internal imports first.
4. Update tests.
5. Update registry/bootstrap imports.
6. Remove temporary compatibility modules at the end of that pipeline’s move.

That keeps each slice reviewable and avoids one giant broken-import phase.

---

## Recommended Implementation Order

1. `plan_mapping`
2. `master_schema`
3. `process_single_claim`
4. `process_single_claim_enhanced`
5. `build_corpus`
6. `denied_claims_remediation` final cleanup
7. `chargemaster`
8. global cleanup of `components/prompts` and `components/processors`

Reason:
- `plan_mapping` and `master_schema` have the clearest pipeline-owned gateways
- `process_single_claim*` are the biggest wins for prompt/processors colocation
- `build_corpus` and `chargemaster` are smaller cleanup passes afterward

---

## Reviewable Deliverables Per Pipeline

For each migrated pipeline, the PR section should show:
- source files moved
- new package structure
- what remained shared and why
- import compatibility approach
- tests updated
- explicit statement that behavior was not intended to change

---

## Concrete First Slice

If you want the best place to start implementation, start with `plan_mapping`:

- create `app/pipelines/plan_mapping/`
- move prompt, gateways, and processors there
- convert flat [plan_mapping.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/plan_mapping.py) into `pipeline.py`
- update registry imports
- update tests
- delete old `components/processors/plan_mapping` package

That is the cleanest pilot for the architecture you want, and it will set the pattern for `master_schema` and the single-claim flows.
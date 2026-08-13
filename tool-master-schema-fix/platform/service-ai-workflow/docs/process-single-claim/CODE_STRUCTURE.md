# Code Structure Reference

This document describes the current `process_single_claim_enhanced` package
layout and the responsibilities of each area after the coverage refactor.

## Package Layout

```text
service-ai-workflow/app/pipelines/process_single_claim_enhanced/
  __init__.py
  pipeline.py
  denial_synthesizer_enhanced.py
  downstream_contract_adapter.py
  payer_policy_mapper_enhanced.py
  bm25_retriever.py

  clinical/
    __init__.py
    analyzers.py
    merge.py
    orchestrator.py

  coverage/
    __init__.py
    node.py
    policy_fetch.py
    selection.py
    transforms.py
    upstream.py
    verification.py

  service_lines/
    __init__.py
    agent.py
    formatting.py
    models.py
    orchestrator.py
    repair.py
    toolset.py
    validation.py

  tools/
    __init__.py
    finalization.py
    logging.py
    openai_adapter.py
    runner.py
```

## Responsibility Map

### `pipeline.py`

Owns only the end-to-end Haystack graph:
- claim retrieval
- claim formatting
- denial synthesis
- clinical orchestration
- coverage analysis from upstream policy enrichment
- per-line orchestration
- downstream recommendation stages
- frontend shaping and persistence

### `clinical/`

Owns clinical evidence extraction and merge behavior.

- [analyzers.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/clinical/analyzers.py): source-specific analyzer nodes
- [merge.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/clinical/merge.py): merge component for analyzer outputs
- [orchestrator.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/clinical/orchestrator.py): small supercomponent wiring analyzers + merge

### `coverage/`

Owns policy and coverage behavior.

- [node.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/coverage/node.py): coverage coordinator starting from upstream `policy_bot_enrichment`
- [upstream.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/coverage/upstream.py): adapters for upstream master-schema enrichment
- [policy_fetch.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/coverage/policy_fetch.py): shortlisted policy detail and policy text retrieval helpers
- [selection.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/coverage/selection.py): best-fit policy selection from the resolved upstream shortlist
- [transforms.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/coverage/transforms.py): line normalization and deterministic coverage helpers
- [verification.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/coverage/verification.py): policy-text verification sub-agent

### `service_lines/`

Owns per-denied-line recommendation behavior.

- [agent.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/service_lines/agent.py): service-line agent node and executor
- [formatting.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/service_lines/formatting.py): prompt formatting helpers
- [validation.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/service_lines/validation.py): evidence completeness and final validation helpers
- [repair.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/service_lines/repair.py): repair prompt generation
- [toolset.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/service_lines/toolset.py): service-line tool construction
- [models.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/service_lines/models.py): local structured recommendation model used by the enhanced path
- [orchestrator.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/service_lines/orchestrator.py): concurrent execution across denied lines

### `tools/`

Owns shared tool-agent runtime infrastructure.

- [runner.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/tools/runner.py): iterative tool loop and final JSON pass
- [openai_adapter.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/tools/openai_adapter.py): message / tool-call conversion helpers
- [finalization.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/tools/finalization.py): JSON parsing, validation shortcuts, evidence block assembly
- [logging.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/tools/logging.py): structured logging helpers

## Architectural Intent

The key rule is that orchestration modules should read like orchestration
modules:
- `pipeline.py`, `clinical/orchestrator.py`, and `service_lines/orchestrator.py`
  should mostly describe sequencing and wiring.

The stateful or policy-heavy logic lives below them:
- tool runtime behavior in `tools/`
- policy analysis in `coverage/`, starting from upstream master-schema
  enrichment
- service-line recommendation policy in `service_lines/`

That separation is what keeps the package maintainable as the enhanced
workflow grows.

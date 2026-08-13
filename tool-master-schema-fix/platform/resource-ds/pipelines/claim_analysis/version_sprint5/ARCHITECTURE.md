---
title: Claim Analysis Pipeline version_sprint5 — Architecture
date_created: 2026-02-17
last_updated: 2026-02-17
---

# Architecture — Claim Analysis Pipeline version_sprint5

## Source of truth for flow
The end-to-end pipeline flow, stages, and the 9 active component list live in:
- `README.md` (pipeline overview + architecture diagram + usage + env vars)

This document captures the architectural rules that affect implementation changes.

## Key architectural invariants
- 9 active components with stable stage ordering (see `README.md`)
  - `policy_verificator` and `consensus_mediator` directories remain in the repo but are no longer wired.
- Clinical components (HOPI, Physical Exam, DAP, Orders) are **logically independent** — no data dependency between them. Current implementation runs them sequentially; parallelization is a planned next step.
  - `ClinicalImages` is **not yet implemented**; its directory and stub remain in the repo but the component is not wired.
- **ServiceLineRecommender uses tool calling** for inline policy verification:
  - `select_policy`: lists catalog policies that cover a given CPT (uses `policy_catalog`)
  - `search_policy_text`: BM25 over policy text fetched by CoverageEvaluator
  - `check_code_coverage`: deterministic code-list lookup from CoverageEvaluator output
  - Max 5 tool iterations per denied line (hard cap in `AgentRunner`)
  - `appeal_arguments` output field is `List[str]` — list of argument sentences, not a single string
  - When `ClinicalImages` is implemented: `images_analysis` should go into working_memory only, not be forwarded directly to ServiceLineRecommender
- Debug bundle stability when enabled:
  - includes `final_output.json` and `working_memory.json`
  - working memory retains intermediate outputs for traceability
  - tool call history per denied line preserved via AgentRunner debug bundles
- Dev fast-path remains available:
  - `--skip-images` flag exists in the orchestrator; currently a no-op since `ClinicalImages` is not yet implemented

## Orchestrator vs. components
### Orchestrator (`run_full_pipeline.py`)
Owns:
- sequencing and stage orchestration
- clinical component dispatch (currently sequential; logically parallel — parallelization is next)
- debug bundle assembly and output layout
- top-level error propagation and user-facing status

### Components (`components/*`)
Own:
- single-responsibility transformations
- Pydantic input/output schemas (`models.py`)
- LLM prompting templates (`prompts.py`, if applicable)
- component-local error mapping and validation
- deterministic defaults where feasible (e.g., low temperature)

### ServiceLineRecommender tool layer (`components/service_line_recommender/tools.py`)
Owns:
- OpenAI-format tool definitions (`TOOLS`) — 3 tools: `select_policy`, `search_policy_text`, `check_code_coverage`
- `build_tool_executor(policy_bm25, coverage_analysis, policy_catalog)` — binds BM25 index, coverage data, and policy catalog to the tool executor
- `build_policy_bm25(policy_text)` — constructs BM25 index from CoverageEvaluator-fetched policy text
- Error isolation: tool errors return `{"error": "..."}` dicts, never raise — agent continues with partial evidence

### AgentRunner (`utils/agent_runner.py`) — structured output hardening
- `run_tool_enabled_step` accepts a `post_validate: Callable[[dict], None]` callback invoked after `jsonschema` validation; `RuntimeError` from it triggers a retry
- `_extract_all_json_objects(text)`: brace-depth parser extracts every balanced `{...}` block; retry loop tries each in order — handles model emitting original + self-corrected object back-to-back
- `_build_retry_schema(schema)`: strips `description` fields on retry calls (~40–60% token reduction)
- Final structured call injects tool-result evidence inline in the user message so the model cannot ignore it

## Working memory discipline
- Treat `working_memory` as a compatibility surface:
  - additive changes preferred
  - avoid renaming/removing keys without migration notes and versioning
- Namespacing:
  - component outputs should be stored under stable, component-identified keys
- Traceability:
  - preserve enough intermediate state to reproduce final decisions in debug bundles

## LLM call policy (recommended defaults)
- Prefer deterministic behavior for semi-production:
  - low temperature unless justified
- All LLM interactions must:
  - have timeouts
  - document retry behavior
  - surface failures as explicit error states (not silent fallbacks)

## Policy verification contract
- Policy verification remains BM25 + LLM assisted (per README).
- Changing verification inputs/outputs or interpretation rules is contract-affecting:
  - update docs + tests
  - add migration notes or version bump.

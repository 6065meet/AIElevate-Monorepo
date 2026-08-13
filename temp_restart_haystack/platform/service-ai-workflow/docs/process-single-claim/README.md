# Process Single Claim

The enhanced single-claim flow lives under [process_single_claim_enhanced](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced). It keeps the same end-to-end Haystack pipeline shape, but the internal package is now organized by concern instead of by a few large files.

## What It Does

The pipeline still executes the same broad stages:
1. Retrieve and format the claim.
2. Synthesize denials.
3. Run parallel clinical evidence analyzers.
4. Run policy / coverage analysis from upstream master-schema enrichment.
5. Process each denied service line independently.
6. Generate downstream recommendation artifacts.
7. Enrich codes and build frontend output.
8. Persist the processed claim.

## Current Layout

The main pipeline entrypoint is [pipeline.py](/Users/matthew.degenaro/dev/platform/service-ai-workflow/app/pipelines/process_single_claim_enhanced/pipeline.py).

The package is now split into narrower subpackages:

```text
process_single_claim_enhanced/
  pipeline.py
  clinical/
    analyzers.py
    merge.py
    orchestrator.py
  coverage/
    node.py
    policy_fetch.py
    selection.py
    transforms.py
    upstream.py
    verification.py
  service_lines/
    agent.py
    formatting.py
    models.py
    orchestrator.py
    repair.py
    toolset.py
    validation.py
  tools/
    finalization.py
    logging.py
    openai_adapter.py
    runner.py
```

## Design Notes

- `pipeline.py` is orchestration-only.
- `clinical/` owns analyzer execution and merge behavior.
- `coverage/` owns consumption of upstream `policy_bot_enrichment`, shortlist detail resolution, policy selection, deterministic coverage checks, and policy-text verification. It also contains the MCP response-shape handling needed to extract policy text reliably from PolicyBot.
- `service_lines/` owns per-line recommendation generation, validation, repair prompting, and toolset construction. Its policy toolset now works from the resolved `policy_catalog` produced by enhanced coverage rather than rediscovering candidates independently.
- `tools/` owns the shared tool-agent runtime: OpenAI/Haystack message adapters, structured finalization, logging helpers, and the main tool loop.

## Why This Split Exists

The enhanced package had accumulated repeated tool-agent helpers and several modules with too many reasons to change. The cleanup reduces that by:
- centralizing shared tool-runner logic,
- separating policy selection from policy verification,
- separating service-line formatting, validation, and repair behavior,
- and making the top-level orchestration files small again.

## Related Docs

- [CODE_STRUCTURE.md](/Users/matthew.degenaro/dev/platform/service-ai-workflow/docs/process-single-claim/CODE_STRUCTURE.md)
- [PIPELINE_ARCHITECTURE.md](/Users/matthew.degenaro/dev/platform/service-ai-workflow/docs/process-single-claim/PIPELINE_ARCHITECTURE.md)
- [process_single_claim_enhanced.md](/Users/matthew.degenaro/dev/platform/service-ai-workflow/docs/pipelines/process_single_claim_enhanced.md)
- [process_single_claim_enhanced_policy_analysis_proposal.md](/Users/matthew.degenaro/dev/platform/service-ai-workflow/docs/pipelines/process_single_claim_enhanced_policy_analysis_proposal.md)

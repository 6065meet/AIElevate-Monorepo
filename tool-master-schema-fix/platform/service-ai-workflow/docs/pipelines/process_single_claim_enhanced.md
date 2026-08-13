# Process Single Claim Enhanced Pipeline

`ProcessSingleClaimEnhancedPipeline` is the richer successor to the legacy
single-claim workflow. It keeps the same downstream persistence contract while
replacing denial synthesis, clinical evidence analysis, coverage analysis, and
service-line recommendation logic with more structured components.

The main architectural change in the current coverage path is that enhanced
coverage now starts from upstream `policy_bot_enrichment` persisted on the
master-schema claim document. That upstream payload provides the per-line policy
shortlist; the enhanced pipeline then resolves full details for that shortlist,
selects the best-fit policy, fetches policy text, and verifies coverage. The
resolved `policy_catalog` is also the authoritative policy universe exposed to
the downstream service-line agent.

## Purpose

- remediate one claim with richer policy and service-line reasoning
- preserve the same save/front-end contract expected by downstream callers
- support feature-flag-driven rollout beside the legacy flow

## Inputs

- `claim_id`
- `organization_id`

## Outputs

- `save_result`
- `frontend_output`

## Major Stages

1. Claim retrieval and base formatting
2. Enhanced denial synthesis
3. Enhanced clinical evidence orchestration (HOPI, DAP, PhysEx, Orders, **Clinical Notes**)
4. Coverage analysis from upstream-enriched policy shortlist
5. Enhanced service-line orchestration
6. Downstream recommendation stages reused from the legacy path
7. Frontend transformation and persistence

## Diagram

```mermaid
flowchart TD
    A[claim_id organization_id]
    B[ClaimRetrieverNode<br/>reads master_schema]
    C[ClaimFormatterNode<br/>exposes service lines + clinical data]
    D[DenialSynthesizerEnhancedNode]
    E[ClinicalEvidenceOrchestratorEnhancedNode]
    E1[Parallel Analysis:<br/>HOPI, DAP, PhysEx, Orders, Notes]
    E2[Merge into MergedClinicalContextEnhanced]
    F[CoverageAnalysisEnhancedNode]
    F1[Match denied line to upstream<br/>policy_bot_enrichment by reference_id]
    F2[Resolve full PolicyBot details<br/>for upstream shortlist]
    F3[Select best-fit policy]
    F4[Fetch policy text + verify coverage]
    G[ServiceLineProcessingOrchestratorEnhancedNode]
    H[DownstreamContractAdapterNode]
    I[FinalServiceLineRecommendationsAgentNode]
    J[Update837AgentNode]
    K[RecToFrontendAgentNode]
    L[CodeSearchAndValidationPipeline]
    M[FrontendTransformNode]
    N[KPICalculatorNode]
    O[SaveProcessedClaimNode]

    A --> B
    B --> C
    B --> D
    C --> D
    C --> E
    D --> E
    E --> E1 --> E2
    D --> F
    C --> F
    F --> F1 --> F2 --> F3 --> F4
    D --> G
    E2 --> G
    F --> G
    G --> H
    H --> I
    H --> K
    I --> J
    H --> L
    C --> M
    K --> M
    L --> M
    J --> M
    M --> N
    N --> O
```

## Clinical Evidence Orchestration

The enhanced pipeline replaces the monolithic clinical extraction with a parallel orchestration of source-specific agents:

- **HOPI Agent**: Extracts History of Present Illness.
- **Physical Exam Agent**: Extracts physical examination findings.
- **DAP Agent**: Extracts Diagnosis, Assessment, and Plan history.
- **Orders Agent**: Extracts clinical orders history.
- **Clinical Notes Agent**: Extracts insights from raw historical clinical notes (requires `text_extraction_status` to be "success").

These agents run in parallel and are merged by the `MergeEnhancedEvidenceComponent` into a `MergedClinicalContextEnhanced` object. This merged context contains:
1.  A structured `overall_clinical_summary` with section headers (e.g., `## CLINICAL NOTES`).
2.  A `service_line_evidence` array containing line-specific clinical justifications.

This enriched context is then passed to the `ServiceLineProcessingOrchestratorEnhancedNode` to inform line-level recommendations.

## Coverage Boundary

Upstream master schema owns:
- payer/plan resolution
- candidate policy discovery per service line
- shortlist persistence as `policy_bot_enrichment`

Enhanced single-claim owns:
- joining denied lines to that shortlist
- resolving structured policy details for the shortlisted IDs
- selecting the best-fit policy
- fetching policy text
- deterministic and text-based coverage verification
- exposing `coverage_by_line` and `policy_catalog` downstream
- constraining downstream service-line tooling to the resolved catalog instead
  of rediscovering policies from MCP

## MCP Parsing Notes

Enhanced coverage consumes two different kinds of PolicyBot MCP responses:

- `query_policies`, which is parsed as structured result data via
  `parse_mcp_result()`
- `query_policy_text`, which may arrive as direct text, `structuredContent.text`,
  or `content[*].text` wrapping a JSON object

The policy-text fetcher in `policy_fetch.py` explicitly supports those envelope shapes through a text-specific extractor instead of relying on a single top-level `text` field or on the structured result-list parser.

## Relationship to Other Pipelines

The enhanced pipeline is selected by `UnifiedClaimProcessor` when the
`release-ai-11730-process-single-claim-enhanced` LaunchDarkly flag evaluates to
enabled for the current runtime context.

## Related Design Docs

- [Proposed Policy Analysis Changes](./process_single_claim_enhanced_policy_analysis_proposal.md)

```mermaid
flowchart LR
    UCP[Unified Claim Processor]
    FF[LaunchDarkly feature flag]
    PSC[Legacy single-claim]
    PSCE[Enhanced single-claim]
    UCP --> FF
    FF -->|disabled| PSC
    FF -->|enabled| PSCE
```

# Pipeline Architecture: Process Single Claim

This document describes the legacy `ProcessSingleClaimPipeline`.

For the enhanced flow, including the newer upstream-enrichment-driven coverage
path, see
[process_single_claim_enhanced.md](/Users/matthew.degenaro/dev/platform/service-ai-workflow/docs/pipelines/process_single_claim_enhanced.md).

## Overview

`ProcessSingleClaimPipeline` is a Haystack supercomponent that orchestrates the complete healthcare claim remediation workflow. The pipeline implements an 8-stage processing architecture with strategic parallelization for efficiency.

## Pipeline Stages

### Stage 1: Claim Retrieval + Formatting (Sequential)
**Components:** `ClaimRetrieverNode` → `ClaimFormatterNode` → `DenialSynthesizerNode`

- **ClaimRetrieverNode**: Retrieves claim via the data service with multi-tenant isolation (filters by claim_id AND organization_id)
- **ClaimFormatterNode**: Builds the compact working-memory object used by agents
- **DenialSynthesizerNode**: Analyzes claim to identify denied service lines and creates structured `Denial` object

```
claim_id, organization_id
  → ClaimRetrieverNode
  → claim_document
  → ClaimFormatterNode
  → working_memory
  → DenialSynthesizerNode
  → denial
```

### Stage 2: Clinical Evidence Analysis (4 Parallel)
**Components:** 4 agent nodes running in parallel

- **HopiAgentNode**: History of Present Illness analysis
- **PhysicalExamAgentNode**: Physical examination analysis
- **DapAgentNode**: Diagnostic assessment plan analysis
- **OrdersAgentNode**: Medical orders analysis

Each receives working memory and denial, producing a `ClinicalEvidenceBundle`.

```
working_memory ─┬→ HopiAgentNode
                ├→ PhysicalExamAgentNode
                ├→ DapAgentNode
denial          └→ OrdersAgentNode
                   ↓ (parallel)
```

### Stage 3: Clinical Evidence Merge (Sequential)
**Component:** `ClinicalEvidenceOrchestratorNode`

Merges all 4 clinical bundles into unified `MergedClinicalContext` containing:
- Aggregated service line evidence
- Optional overall clinical summary

```
hopi_bundle, pe_bundle, dap_bundle, orders_bundle, denial
  → ClinicalEvidenceOrchestratorNode
  → merged_context
```

### Stage 4: Service Line Remediation (N Parallel)
**Components:** `ServiceLineProcessingOrchestratorNode` (orchestrator) + `ServiceLineRemediationPipeline` (supercomponent)

For each denied service line (N instances in parallel):
1. Lead analysis
2. Structured formatting
3. Post-processing (timestamps, IDs)

Results joined with ListJoiner.

```
denial, merged_context
  → ServiceLineProcessingOrchestratorNode
  → N × ServiceLineRemediationPipeline (parallel)
  → ListJoiner
  → service_lines_results
```

### Stage 5: Recommendation Generation (Sequential + Parallel)
**Components:** final recs → update 837, plus a parallel frontend summary

1. **FinalServiceLineRecommendationsAgentNode**
   - Input: service_lines_results
   - Output: per-line instructions

2. **Update837AgentNode**
   - Input: final_recommendations (+ optional original_837)
   - Output: Updated X12 837 document (or "same")

3. **RecToFrontendAgentNode**
   - Input: service_lines_results
   - Output: claim-level summary

```
service_lines_results ─┬→ FinalServiceLineRecommendationsAgentNode → final_recommendations
                       │                                               ↓
                       │                                    Update837AgentNode → updated_837
                       └→ RecToFrontendAgentNode → frontend_recommendation
```

### Stage 6: Code Validation & Enrichment (Supercomponent)
**Component:** `CodeSearchAndValidationPipeline`

Sub-pipeline:
1. Extract unique DX/CPT codes from service lines
2. Query the data service for code metadata
3. Enrich service lines with code mappings

```
service_lines_results
  → CodeSearchAndValidationPipeline
    ├→ PrepInputNode
    ├→ SearchCodesNode
    └→ CodeValidatorNode
  → enriched_service_line_data
```

### Stage 7: Frontend Transformation (Sequential)
**Component:** `FrontendTransformNode`

Combines claim data into frontend-ready schema:
- Claim metadata + working memory service lines
- Clinical recommendations + service line enrichment
- 837 logic: uses updated_837 if changed, original otherwise
- Timestamps and confidence scores

```
claim_document, working_memory, frontend_recommendation,
enriched_service_line_data, updated_837
  → FrontendTransformNode
  → frontend_output
```

### Stage 8: Persistence (Sequential)
**Component:** `SaveProcessedClaimNode`

Saves processed claim to "haystack_claims" via the data service using insert mode.
- Auto-generates document ID
- Returns data service response

```
frontend_output
  → SaveProcessedClaimNode
  → save_result
```

## Data Models

### Inputs
```python
claim_id: str              # Claim identifier
organization_id: str       # Multi-tenant organization ID
```

### Key Data Models

| Stage | Output Type | Purpose |
|-------|-------------|---------|
| 1 | `claim: dict`, `working_memory: dict`, `denial: Denial` | Raw claim + working memory + parsed denials |
| 2 | `hopi_bundle`, `pe_bundle`, `dap_bundle`, `orders_bundle` (`ClinicalEvidenceBundle`) | Clinical evidence |
| 3 | `merged_context: MergedClinicalContext` | Aggregated clinical evidence |
| 4 | `service_lines_results: list[ServiceLineOutput]` | Remediated service lines |
| 5 | `recommendations: FinalServiceLineRecommendations`, `updated_837: Updated837`, `frontend_recommendation: ClaimFrontendRecommendation` | Recommendations + 837 |
| 6 | `enriched_data: list[dict]` | Service lines with code metadata |
| 7 | `frontend_output: dict` | Frontend-ready claim object |
| 8 | `save_result: dict` | Data service response |

### Output
```python
result: dict[str, Any]  # Data service save result
```

## Parallelization Strategy

**Parallel Points:**

1. **4 Clinical Analyzers** (Stage 2): All concurrent
2. **N Service Lines** (Stage 4): One per denied line
3. **Frontend Summary** (Stage 5): Parallel with 837 update
4. **Code Validation** (Stage 6): Concurrent with Stage 5

**Data Dependencies:**
```
Stage 1 → Stage 2 → Stage 3 → Stage 4 ─┬→ Stage 5 ─┐
                                        └→ Stage 6 ─┤→ Stage 7 → Stage 8
```

**Speedup Factors:**
- Clinical evidence: ~4×
- Service line processing: ~N×
- Recommendations: ~2× (summary + 837 update)
- Total: Significant, bounded by Stage 1 & 7 (sequential bottlenecks)

## Multi-Tenant Isolation

**Enforcement:** Data service query filters
```python
bool_query = {
    "bool": {
        "must": [
            {"term": {"claim.claimIdNumber.keyword": claim_id}},
            {"term": {"org_id.keyword": organization_id}}
        ]
    }
}
```

**Applied at:** ClaimRetrieverNode (Stage 1)
**Propagated through:** organization_id included in all downstream objects
**Persistence:** Document ID structure maintains isolation

**Result:** No cross-organization data leakage possible.

## Error Handling

| Error | Source | Handling |
|-------|--------|----------|
| DataServiceUnavailable | ClaimRetrieverNode | Propagates to caller |
| ValueError | Code validation | Returns empty enrichment |
| RuntimeError | Persistence | Propagates to caller |
| LLM Errors | Recommendation agents | Structured output retry |

## Extension Points

### Adding New Clinical Analyzer
1. Create a new agent node returning `ClinicalEvidenceBundle`
2. Add it to the internal pipeline in `ClinicalEvidenceOrchestratorNode`
3. Wire its output into the evidence merger
4. Update `MergedClinicalContext` usage if the schema changes

### Adding New Recommendation Agent
1. Create agent component
2. Add to Stage 5 wiring
3. Wire outputs to `FrontendTransformNode` if frontend needs it

### Changing Persistence
1. Replace SaveProcessedClaimNode
2. Implement same interface: `run_async(frontend_output: dict) → save_result: dict`

### Custom Code Validation
1. Replace CodeSearchAndValidationPipeline
2. Maintain output: `enriched_service_line_data: list[dict]`

## Integration Example

```python
from app.pipelines.process_single_claim.processors import ProcessSingleClaimPipeline

# Create pipeline
pipeline = ProcessSingleClaimPipeline()

# Run with claim data
result = await pipeline.run_async(
    claim_id="CLM-12345",
    organization_id="ORG-789",
)

# Access saved result
save_response = result["result"]
print(save_response)
```

## Performance Characteristics

| Metric | Value | Notes |
|--------|-------|-------|
| Throughput | Limited by Stages 1 & 7 | Sequential bottlenecks |
| Memory | O(N) | Accumulates all service line objects |
| Scalability | Linear with denied lines | Stage 4 scales with N |
| Typical Latency | 30-120s | Depends on LLM API latency |

## Future Optimizations

1. **Streaming Results**: Stream enriched lines as they complete
2. **Early Exit**: Skip validation if confidence below threshold
3. **Caching**: Cache code metadata across claims
4. **Batch Processing**: Process multiple claims through pipeline
5. **LLM Batching**: Batch agents across multiple claims

## Technical Implementation Notes

### Haystack Supercomponent
- Uses `@super_component` decorator
- AsyncPipeline internally
- Exposes clean input/output sockets
- Components wired via `pipeline.connect()`

### Component Pattern
- All components use `async def run_async()`
- Typed inputs/outputs
- Pydantic models for complex types
- Error propagation through exceptions

### Dependency Injection
- Components accept optional dependencies
- Allows mocking for unit tests
- Configuration via init parameters

### Type Safety
- 20+ Pydantic models with strict validation (`extra="forbid"`)
- Type hints on all functions
- ConfigDict enforces schema compliance

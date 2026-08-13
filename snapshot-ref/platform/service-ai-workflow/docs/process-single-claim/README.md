# Process Single Claim Pipeline

The **Process Single Claim** pipeline is the core healthcare claim remediation system in service-ai-workflow. It orchestrates an 8-stage Haystack supercomponent pipeline that takes a claim from retrieval through final persistence in the data service.

## Quick Start

### What It Does
Analyzes healthcare claims and generates remediation recommendations by:
1. Retrieving claim from the data service (multi-tenant filtered)
2. Formatting claim into working memory for agents
3. Synthesizing denial information
4. Running 4 parallel clinical evidence analyzers + merge
5. Processing each denied service line independently
6. Generating final recommendations and updating the 837 (in sequence)
7. Enriching codes and transforming for frontend display
8. Persisting results to the data service

### Architecture at a Glance
```
Claim Retrieval
  ↓
Claim Formatting (Working Memory)
  ↓
Denial Synthesis
  ↓
Clinical Evidence (4 parallel analyzers)
  ↓
Service Line Processing (N parallel lines)
  ↓
Recommendations + 837 Update (sequential)
  ↓
Code Validation (parallel with Stage 5)
  ↓
Frontend Transform
  ↓
Persistence
```

### Usage
```python
from app.components.processors.process_single_claim import ProcessSingleClaimPipeline

pipeline = ProcessSingleClaimPipeline()
result = await pipeline.run_async(
    claim_id="CLM-12345",
    organization_id="ORG-789",
)
```

## Documentation

- **[PIPELINE_ARCHITECTURE.md](PIPELINE_ARCHITECTURE.md)** — Complete 8-stage architecture, data flow, and integration guide
- **[CODE_STRUCTURE.md](CODE_STRUCTURE.md)** — Component hierarchy, data models, and technical design decisions

## Key Features

- **Multi-Tenant Safe**: Every query filters by claim_id AND organization_id
- **Parallel Processing**: 4 clinical analyzers + N service lines + code validation
- **Supercomponent Pattern**: Clean encapsulation of complex sub-pipelines
- **Type-Safe**: 20+ Pydantic models with strict validation
- **Haystack 2.x**: Native async support and component reusability

## File Structure

```
app/
├── components/
│   ├── gateways/
│   │   └── claim.py (retrieval + persistence)
│   └── processors/
│       └── process_single_claim/
│           ├── process_single_claim.py ⭐ Main pipeline
│           ├── claim_transform.py (working memory formatter)
│           ├── clinical_evidence_orchestrator.py
│           ├── clinical_evidence_analyzers.py (4 analyzers)
│           ├── denial_synthesizer.py
│           ├── service_line_orchestrator.py
│           ├── service_line_agents.py (lead + format agents)
│           ├── recommendation_agents.py (final recs + 837 + frontend summary)
│           ├── code_validation.py
│           └── frontend_transform.py
├── models/ (clinical_evidence, denial, service_line, recommendation, code_validation)
└── components/prompts/ (denial, clinical_evidence, service_line, recommendation)
```

## Design Highlights

### Supercomponent Encapsulation
Complex sub-pipelines (clinical evidence merging, service line remediation, code validation) are implemented as Haystack supercomponents to hide internal complexity.

### Dynamic Orchestration
Uses orchestrator pattern with ListJoiner to handle variable number of service lines without fixed N.

### Strategic Parallelization
- 4 clinical analyzers in parallel (inside the orchestrator)
- N service lines processed in parallel
- Recommendations and 837 update are sequential; frontend summary runs in parallel with 837
- Significant speedup for large claims

### Multi-Tenant by Design
Organization isolation enforced at data service query level, preventing cross-org data leakage.

## Next Steps

1. Read [PIPELINE_ARCHITECTURE.md](PIPELINE_ARCHITECTURE.md) for complete technical details
2. See [CODE_STRUCTURE.md](CODE_STRUCTURE.md) for component breakdown and data models
3. Check `app/components/processors/process_single_claim/process_single_claim.py` for main orchestrator code
4. Review component docstrings for individual node implementations

## Extension Examples

### Adding a New Clinical Analyzer
1. Create an agent node returning `ClinicalEvidenceBundle`
2. Add to ClinicalEvidenceOrchestratorNode imports
3. Wire in __init__()
4. Update MergedClinicalContext usage if the schema changes

### Adding a New Recommendation Agent
1. Create agent component
2. Add to Stage 5 in main pipeline
3. Wire outputs to FrontendTransformNode if needed

### Changing Persistence Target
1. Replace SaveProcessedClaimNode
2. Maintain same output type: `save_result: dict[str, Any]`

## Support

- **Architecture questions**: See PIPELINE_ARCHITECTURE.md
- **Component details**: See CODE_STRUCTURE.md and component docstrings
- **Data model questions**: See models/ directory and CODE_STRUCTURE.md → Component to Model Mapping
- **Integration**: See PIPELINE_ARCHITECTURE.md → Integration Usage section

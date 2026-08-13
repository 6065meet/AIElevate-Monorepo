# Code Structure Reference

## Directory Layout

```
service-ai-workflow/
├── app/
│   ├── components/
│   │   ├── gateways/
│   │   │   ├── claim.py
│   │   │   │   ├── ClaimRetrieverNode: Fetch claim via data service with multi-tenant filter
│   │   │   │   ├── SearchMedicalCodesNode: Look up code metadata
│   │   │   │   └── SaveProcessedClaimNode: Insert to data service (auto ID)
│   │   │   └── data_service.py: Generic data service reader/writer components
│   │   │
│   │   ├── processors/
│   │   │   └── process_single_claim/
│   │   │       ├── process_single_claim.py ⭐ Main orchestrator
│   │   │       │   └── ProcessSingleClaimPipeline: 8-stage supercomponent
│   │   │       ├── claim_transform.py
│   │   │       │   └── ClaimFormatterNode: Build working memory
│   │   │       ├── denial_synthesizer.py
│   │   │       │   └── DenialSynthesizerNode: Parse denials from claim
│   │   │       ├── clinical_evidence_analyzers.py
│   │   │       │   ├── HopiAgentNode
│   │   │       │   ├── PhysicalExamAgentNode
│   │   │       │   ├── DapAgentNode
│   │   │       │   └── OrdersAgentNode
│   │   │       ├── clinical_evidence_orchestrator.py
│   │   │       │   └── ClinicalEvidenceOrchestratorNode: Merge 4 bundles
│   │   │       ├── service_line_agents.py
│   │   │       │   ├── LeadServiceLineAgentNode
│   │   │       │   └── FormatServiceLineAgentNode
│   │   │       ├── service_line_orchestrator.py
│   │   │       │   └── ServiceLineProcessingOrchestratorNode: Dynamic N instances
│   │   │       ├── recommendation_agents.py
│   │   │       │   ├── FinalServiceLineRecommendationsAgentNode
│   │   │       │   ├── Update837AgentNode
│   │   │       │   └── RecToFrontendAgentNode
│   │   │       ├── code_validation.py
│   │   │       │   └── CodeSearchAndValidationPipeline: Supercomponent
│   │   │       └── frontend_transform.py
│   │   │           └── FrontendTransformNode: Shape for UI
│   │   │
│   │   └── prompts/
│   │       ├── denial.py
│   │       ├── clinical_evidence.py
│   │       ├── service_line.py
│   │       └── recommendation.py
│   │
│   ├── models/
│   │   ├── denial.py: Denial, DeniedServiceLine
│   │   ├── clinical_evidence.py: MergedClinicalContext, ServiceLineEvidence
│   │   ├── service_line.py: ServiceLineOutput, LeadServiceLineAnalysis
│   │   ├── recommendation.py: FinalServiceLineRecommendations, Updated837, ClaimFrontendRecommendation
│   │   └── code_validation.py: PreparedCodeInput, CodeMetadata, EnrichedServiceLineData
│   │
│   ├── main.py: FastAPI app
│   ├── core/
│   │   └── config.py: Settings (data service URL, LLM keys, etc.)
│   │
│   └── utils/
│       └── logging.py: JSON logging
│
├── docs/
│   └── process-single-claim/
│       ├── README.md: Quick start guide
│       ├── PIPELINE_ARCHITECTURE.md: 8-stage architecture
│       └── CODE_STRUCTURE.md: This file
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
│
├── Dockerfile
├── pyproject.toml
└── poetry.lock
```

## Component Hierarchy

```
ProcessSingleClaimPipeline (@super_component)
│
├─ Stage 1: Sequential
│  ├─ ClaimRetrieverNode
│  ├─ ClaimFormatterNode
│  └─ DenialSynthesizerNode
│
├─ Stage 2: Parallel (4 concurrent)
│  ├─ HopiAgentNode
│  ├─ PhysicalExamAgentNode
│  ├─ DapAgentNode
│  └─ OrdersAgentNode
│
├─ Stage 3: Sequential (Merge)
│  └─ ClinicalEvidenceOrchestratorNode (@super_component)
│
├─ Stage 4: Parallel (N instances)
│  ├─ ServiceLineProcessingOrchestratorNode
│  │  └─ ServiceLineRemediationPipeline (@super_component) [N instances]
│  │     ├─ LeadServiceLineAgentNode
│  │     ├─ FormatServiceLineAgentNode
│  │     └─ _PostProcessServiceLineComponent
│  └─ ListJoiner (collects results)
│
├─ Stage 5: Sequential + Parallel
│  ├─ FinalServiceLineRecommendationsAgentNode
│  ├─ Update837AgentNode
│  └─ RecToFrontendAgentNode (parallel with Update837AgentNode)
│
├─ Stage 6: Supercomponent
│  └─ CodeSearchAndValidationPipeline (@super_component)
│     ├─ PrepInputNode
│     ├─ SearchCodesNode
│     └─ CodeValidatorNode
│
├─ Stage 7: Sequential
│  └─ FrontendTransformNode
│
└─ Stage 8: Sequential
   └─ SaveProcessedClaimNode
```

## Data Model Mapping

### Input Models
```python
# Main pipeline input
claim_id: str
organization_id: str
```

### Stage Outputs

| Stage | Model | Purpose |
|-------|-------|---------|
| 1 | `claim: dict`, `working_memory: dict`, `Denial` | Raw claim + working memory + denials |
| 2 | `ClinicalEvidenceBundle` (4 bundles) | Structured clinical evidence |
| 3 | `MergedClinicalContext` | Combined clinical evidence |
| 4 | `list[ServiceLineOutput]` | Remediated service lines |
| 5 | `FinalServiceLineRecommendations`, `Updated837`, `ClaimFrontendRecommendation` | Recommendations + 837 |
| 6 | `list[dict]` | Service lines + code metadata |
| 7 | `dict` | Frontend-ready claim |
| 8 | `dict` | Data service response |

### Model Definitions

**Denial** (Stage 1 output)
```python
class Denial(BaseModel):
    claim_id: str
    claim_level: ClaimLevelDenial
    denied_service_lines: list[DeniedServiceLine]
    # ... more fields
```

**MergedClinicalContext** (Stage 3 output)
```python
class MergedClinicalContext(BaseModel):
    claim_id: str
    overall_clinical_summary: str | None
    service_line_evidence: list[ServiceLineEvidence]
    # ... more fields
```

**ServiceLineOutput** (Stage 4 output)
```python
class ServiceLineOutput(BaseModel):
    claim_id: str
    svc_line_id: str
    recommended_disposition: str
    code_suggestions: list[CodeSuggestion]
    # ... more fields
```

**FinalServiceLineRecommendations** (Stage 5 output)
```python
class FinalServiceLineRecommendations(BaseModel):
    items: list[FinalServiceLineChange]
    # ... more fields
```

### Key Pydantic Features
- `ConfigDict(extra="forbid")`: Strict validation, no unknown fields
- `Field(..., description="...")`: Documented fields
- Type hints on all fields
- Validation via `@field_validator`

## Component to Model Mapping

| Component | Input Models | Output Model |
|-----------|--------------|--------------|
| ClaimRetrieverNode | claim_id, organization_id | `claim: dict` |
| ClaimFormatterNode | claim: dict | `working_memory: dict` |
| DenialSynthesizerNode | claim_id, working_memory: dict | `denial: Denial` |
| HopiAgentNode | working_memory: dict, denial: Denial | `clinical_evidence: ClinicalEvidenceBundle` |
| PhysicalExamAgentNode | working_memory: dict, denial: Denial | `clinical_evidence: ClinicalEvidenceBundle` |
| DapAgentNode | working_memory: dict, denial: Denial | `clinical_evidence: ClinicalEvidenceBundle` |
| OrdersAgentNode | working_memory: dict, denial: Denial | `clinical_evidence: ClinicalEvidenceBundle` |
| ClinicalEvidenceOrchestratorNode | 4×ClinicalEvidenceBundle, denial: Denial | `merged_context: MergedClinicalContext` |
| ServiceLineRemediationPipeline | service_line, context | `output: ServiceLineOutput` |
| FinalServiceLineRecommendationsAgentNode | `list[ServiceLineOutput]` | `recommendations: FinalServiceLineRecommendations` |
| Update837AgentNode | `FinalServiceLineRecommendations` | `updated_837: Updated837` |
| RecToFrontendAgentNode | `list[ServiceLineOutput]` | `frontend_recommendation: ClaimFrontendRecommendation` |
| CodeSearchAndValidationPipeline | `list[ServiceLineOutput]` | `enriched_data: list[dict]` |
| FrontendTransformNode | claim_document, working_memory, recs, enriched, 837 | `frontend_output: dict` |
| SaveProcessedClaimNode | `frontend_output: dict` | `save_result: dict` |

## Async Execution Model

All components use `async def run_async()` compatible with Haystack's AsyncPipeline:

```python
@component
class MyNode:
    @component.output_types(output=dict)
    async def run_async(self, input_data: str) -> dict:
        # async work here
        return {"output": result}
```

**Pipeline Wiring:**
```python
# Sequential stages use connect()
self.pipeline.connect("node1.output", "node2.input")

# Parallel stages:
# - Multiple connects from same source
# - Orchestrator with ListJoiner for N instances
# - Supercomponent handles internal parallelization
```

**Parallelization:** Automatic when components have no inter-dependencies and input is available.

## Prompt Management

All prompts centralized in `app/components/prompts/`:
- `denial.py`: Deny analysis prompts
- `clinical_evidence.py`: Analyzer prompts
- `service_line.py`: Service line prompts
- `recommendation.py`: Recommendation prompts

Each file exports prompt templates used by components.

## Error Handling Patterns

### Try-Except in Components
```python
try:
    result = await self.data_client.search_docs(...)
except Exception as e:
    raise ValueError(f"Search failed: {e}") from e
```

### Validation in Models
```python
class ClaimFrontendRecommendation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    
    instructions: str = Field(..., min_length=1)
    confidence_score: float = Field(..., ge=0.0, le=1.0)
```

### Type Coercion in Components
```python
confidence = frontend_recommendation.get("confidence_score", 0.0)
try:
    confidence = float(confidence)
except (TypeError, ValueError):
    confidence = 0.0
```

## Dependency Injection

Components accept optional dependencies for testability:

```python
class ClaimRetrieverNode:
    def __init__(self, data_client: DataServiceClient | None = None):
        self.data_client = data_client or DataServiceClient()

# Unit test with mock
mock_client = AsyncMock()
node = ClaimRetrieverNode(data_client=mock_client)
```

## Configuration

Components read configuration from:
1. Constructor parameters (preferred)
2. Environment variables (via DataServiceClient)
3. Default values (hardcoded)

Example:
```python
# Constructor
ClaimRetrieverNode(index="claims_custom")

# Environment
DataServiceClient()  # Reads ELASTICSEARCH_HOST from env

# Default
SaveProcessedClaimNode(index="haystack_claims")
```

## Testing Integration Points

### Unit Test (Mocked)
```python
from unittest.mock import AsyncMock

mock_client = AsyncMock()
mock_client.search_docs.return_value = {"hits": {"hits": [...]}}

node = ClaimRetrieverNode(data_client=mock_client)
result = await node.run_async("CLM-001", "ORG-001")
assert result["claim"]["id"] == "CLM-001"
```

### Integration Test (Real ES)
```python
node = ClaimRetrieverNode()
result = await node.run_async("REAL-CLAIM-ID", "REAL-ORG-ID")
assert result["claim"]["id"] == "REAL-CLAIM-ID"
```

### Pipeline Test
```python
pipeline = ProcessSingleClaimPipeline()
result = await pipeline.run_async(
    claim_id="TEST-001",
    organization_id="TEST-ORG",
)
assert result["result"]["success"]
```

## Key Design Decisions

| Decision | Rationale | Trade-off |
|----------|-----------|-----------|
| Supercomponents for fixed topology | Encapsulates reusable sub-pipelines | Less flexibility |
| Orchestrator + ListJoiner for variable N | Handle dynamic service line count | More complex |
| Dict-based intermediate data | Flexibility + ES serialization | Less type safety |
| Claims as single document | Matches ES reality | Larger documents |
| Async throughout | Haystack native + non-blocking | Requires async context |
| Pydantic models strict validation | Catch schema errors early | More verbose |

## Performance Optimization Opportunities

1. **Code Deduplication**: Extract unique codes once, reuse
2. **Batch ES Queries**: Combine multiple code searches
3. **Streaming Results**: Return service lines as they complete
4. **Caching**: Cache code metadata across claims
5. **Async Rate Limiting**: Control concurrent ES queries
6. **LLM Batching**: Group similar LLM calls

## Monitoring & Observability

### Haystack Logging
```python
import logging
logging.basicConfig(level=logging.DEBUG)
```

### Key Log Points
- Component initialization
- Pipeline connection setup
- Component execution (start/end)
- Errors and exceptions

### Custom Instrumentation (Future)
- Execution time per stage
- Memory usage tracking
- LLM token usage
- ES query performance

## Multi-Tenant Safety

Every data service query filters by:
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

Enforced at `ClaimRetrieverNode`, propagated through pipeline.

## Backward Compatibility

Breaking changes from original async function:
- Parameter order: claim_id, organization_id
- Return type: dict with "result" key
- Error handling: Component exceptions

Non-breaking:
- Processing logic identical
- Output schema compatible
- Multi-tenant isolation maintained

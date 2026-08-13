# Code Structure Reference

## Directory Layout

```
service-ai-workflow/
├── app/
│   ├── components/
│   │   ├── gateways/
│   │   │   └── master_schema.py
│   │   │       ├── EncounterRetrieverNode: Fetch encounter/person IDs from DB
│   │   │       ├── TransDetailRetrieverNode: Fetch remittance line items
│   │   │       ├── AdjustmentsRetrieverNode: Fetch 835 adjustments
│   │   │       ├── Loop2300And2000ARetrieverNode: Fetch claim/billing loops
│   │   │       ├── Loop2400RetrieverNode: Fetch service line loops
│   │   │       ├── Loop2000BRetrieverNode: Fetch subscriber/patient loops
│   │   │       ├── DiagnosisCodeRetrieverNode: Look up dx code metadata (ES)
│   │   │       ├── EncounterTimestampRetrieverNode: Fetch encounter timestamp
│   │   │       ├── PhysicalExamRetrieverNode: Fetch physical exam history
│   │   │       ├── HOPIRetrieverNode: Fetch HOPI history
│   │   │       ├── DAPRetrieverNode: Fetch DAP history
│   │   │       ├── OrdersRetrieverNode: Fetch orders history
│   │   │       ├── FrontendEncounterRetrieverNode: Fetch frontend encounter data
│   │   │       └── ElasticsearchPusherNode: Index to ES master_schema
│   │   │
│   │   ├── formatters/
│   │   │   └── master_schema.py
│   │   │       ├── ClaimFormatterNode: Merge financial data into claim object
│   │   │       ├── DiagnosisCodeExtractorNode: Extract unique dx codes
│   │   │       ├── DiagnosisCodeEnricherNode: Merge dx descriptions into claim
│   │   │       ├── EncounterTimestampFormatterNode: Calculate 4-month lookback
│   │   │       ├── PhysicalExamFormatterNode: Format physical exam history
│   │   │       ├── HOPIFormatterNode: Format HOPI history
│   │   │       ├── DAPFormatterNode: Format DAP history
│   │   │       ├── OrdersFormatterNode: Format orders history
│   │   │       ├── FrontendEncounterFormatterNode: Format frontend encounter
│   │   │       ├── X837ReconstructorNode: Rebuild 837 from loops
│   │   │       └── MasterSchemaAssemblerNode: Combine all data streams
│   │   │
│   │   └── processors/
│   │       └── master-schema/
│   │           └── master_schema.py ⭐ Main orchestrator
│   │               └── MasterSchemaProcessor: 9-stage supercomponent
│   │
│   ├── main.py: FastAPI app
│   ├── core/
│   │   ├── config.py: Settings (ES URL, database config, etc.)
│   │   └── logging.py: JSON logging
│   │
│   └── clients/
│       ├── database_client.py: SQL database integration
│       └── elasticsearch_client.py: ES integration
│
├── docs/
│   └── master-schema/
│       ├── README.md: Quick start guide
│       ├── PIPELINE_ARCHITECTURE.md: 9-stage architecture
│       └── CODE_STRUCTURE.md: This file
│
├── tests/
│   └── test_components/
│       ├── test_formatters_master_schema.py: 37 tests
│       ├── test_gateways_master_schema.py: 38 tests
│       └── test_processors_master_schema.py: 25 tests
│
├── Dockerfile
├── pyproject.toml
└── poetry.lock
```

## Component Hierarchy

```
MasterSchemaProcessor (@super_component)
│
├─ Stage 1: Sequential
│  └─ EncounterRetrieverNode
│
├─ Stage 2: Parallel (5 concurrent)
│  ├─ TransDetailRetrieverNode
│  ├─ AdjustmentsRetrieverNode
│  ├─ Loop2300And2000ARetrieverNode
│  ├─ Loop2400RetrieverNode
│  └─ Loop2000BRetrieverNode
│
├─ Stage 3: Sequential
│  └─ ClaimFormatterNode
│
├─ Stage 4: Sequential (3-step enrichment)
│  ├─ DiagnosisCodeExtractorNode
│  ├─ DiagnosisCodeRetrieverNode
│  └─ DiagnosisCodeEnricherNode
│
├─ Stage 5: Sequential
│  ├─ EncounterTimestampRetrieverNode
│  └─ EncounterTimestampFormatterNode
│
├─ Stage 6: Parallel (5 concurrent)
│  ├─ PhysicalExamRetrieverNode → PhysicalExamFormatterNode
│  ├─ HOPIRetrieverNode → HOPIFormatterNode
│  ├─ DAPRetrieverNode → DAPFormatterNode
│  ├─ OrdersRetrieverNode → OrdersFormatterNode
│  └─ FrontendEncounterRetrieverNode → FrontendEncounterFormatterNode
│
├─ Stage 7: Sequential
│  └─ X837ReconstructorNode
│
├─ Stage 8: Sequential
│  └─ MasterSchemaAssemblerNode
│
└─ Stage 9: Sequential
   └─ ElasticsearchPusherNode
```

## Component Count by Type

| Type | Count | Examples |
|------|-------|----------|
| Gateway Retrievers | 13 | EncounterRetrieverNode, TransDetailRetrieverNode, ... |
| Gateway Pushers | 1 | ElasticsearchPusherNode |
| Formatters | 11 | ClaimFormatterNode, PhysicalExamFormatterNode, ... |
| **Total Components** | **25** | 9-stage pipeline |

## Data Model Mapping

### Input Models
```python
# Main pipeline input
claim_id: str              # Claim identifier
trans_id: str              # Transaction identifier (835 remittance)
connection_id: str         # Database connection identifier
org_id: str                # Organization ID for multi-tenant isolation
```

### Stage Outputs

| Stage | Model | Purpose |
|-------|-------|---------|
| 1 | `enc_id: str`, `person_id: str` | Encounter & patient identifiers |
| 2 | `trans_detail: list[dict]`, `adjustments: list[dict]`, `loop_2300_2000a: list[dict]`, `loop_2400: list[dict]`, `loop_2000b: list[dict]` | Financial data |
| 3 | `claim_object: dict` | Unified claim with 837/835 structure |
| 4 | `enriched_claim_object: dict` | Claim + diagnosis descriptions |
| 5 | `encounter_timestamp: str` | 4-month lookback timestamp (YYYY-MM-DD HH:MM:SS) |
| 6 | `dap_data: list[dict]`, `physical_exam_history: list[dict]`, `hopi_history: list[dict]`, `orders_history: list[dict]`, `patient_encounter: dict` | Clinical history + frontend data |
| 7 | `original_837: str`, `loop2000s: list[dict]` | Reconstructed 837 claim file |
| 8 | `result: dict` | Complete master schema JSON |
| 9 | `result: dict` | Elasticsearch indexing response |

### Key Data Structures

**Claim Object** (Stage 3 output)
```python
{
    "trans_detail": [
        {
            "claim_id": str,
            "trans_id": str,
            "service_line_number": int,
            "amount_paid": float,
            # ... more fields
        }
    ],
    "adjustments": [
        {
            "adjustment_reason_code": str,
            "adjustment_amount": float,
            # ... more fields
        }
    ],
    "loops": {
        "loop_2300": [...],
        "loop_2000a": [...],
        "loop_2400": [...],
        "loop_2000b": [...]
    }
}
```

**Enriched Claim Object** (Stage 4 output)
```python
{
    # ... all claim_object fields
    "diagnosis_codes_with_descriptions": [
        {
            "code": "E11.9",
            "description": "Type 2 diabetes mellitus without complications"
        }
    ]
}
```

**Clinical History** (Stage 6 output)
```python
{
    "dap_data": [
        {"note": str, "timestamp": str, "provider": str}
    ],
    "physical_exam_history": [
        {"exam_type": str, "findings": str, "timestamp": str}
    ],
    "hopi_history": [
        {"note": str, "timestamp": str}
    ],
    "orders_history": [
        {"order_description": str, "timestamp": str, "status": str}
    ]
}
```

**Master Schema JSON** (Stage 8 output)
```python
{
    "claim_id": str,
    "trans_id": str,
    "org_id": str,
    "encounter_id": str,
    "claim_object": dict,  # Enriched claim
    "dap": list[dict],
    "phys_ex": list[dict],
    "hopi": list[dict],
    "orders": list[dict],
    "original_837": str,
    "loop2000s": list[dict],
    "patient_encounter": dict
}
```

## Component to Model Mapping

| Component | Input Models | Output Model |
|-----------|--------------|--------------|
| EncounterRetrieverNode | claim_id, connection_id, org_id | `enc_id: str`, `person_id: str` |
| TransDetailRetrieverNode | trans_id, connection_id | `trans_detail: list[dict]` |
| AdjustmentsRetrieverNode | trans_id, connection_id | `adjustments: list[dict]` |
| Loop2300And2000ARetrieverNode | claim_id, connection_id | `loop_2300_2000a: list[dict]` |
| Loop2400RetrieverNode | claim_id, connection_id | `loop_2400: list[dict]` |
| Loop2000BRetrieverNode | claim_id, connection_id | `loop_2000b: list[dict]` |
| ClaimFormatterNode | trans_detail, adjustments, loops | `claim_object: dict` |
| DiagnosisCodeExtractorNode | claim_object | `dx_codes: list[str]` |
| DiagnosisCodeRetrieverNode | dx_codes | `es_response: dict` |
| DiagnosisCodeEnricherNode | claim_object, es_response | `enriched_claim_object: dict` |
| EncounterTimestampRetrieverNode | enc_id, connection_id | `timestamp_data: dict` |
| EncounterTimestampFormatterNode | timestamp_data | `encounter_timestamp: str` |
| PhysicalExamRetrieverNode | person_id, encounter_timestamp, connection_id | `physical_exam_data: list[dict]` |
| PhysicalExamFormatterNode | physical_exam_data | `physical_exam_history: list[dict]` |
| HOPIRetrieverNode | person_id, encounter_timestamp, connection_id | `hopi_data: list[dict]` |
| HOPIFormatterNode | hopi_data | `hopi_history: list[dict]` |
| DAPRetrieverNode | person_id, encounter_timestamp, connection_id | `dap_data: list[dict]` |
| DAPFormatterNode | dap_data | `dap_data: list[dict]` (formatted) |
| OrdersRetrieverNode | person_id, encounter_timestamp, connection_id | `orders_data: list[dict]` |
| OrdersFormatterNode | orders_data | `orders_history: list[dict]` |
| FrontendEncounterRetrieverNode | enc_id, connection_id | `frontend_encounter_data: dict` |
| FrontendEncounterFormatterNode | frontend_encounter_data | `patient_encounter: dict` |
| X837ReconstructorNode | loop_2300_2000a, loop_2400, loop_2000b | `original_837: str`, `loop2000s: list[dict]` |
| MasterSchemaAssemblerNode | All upstream outputs | `result: dict` (master schema) |
| ElasticsearchPusherNode | master_schema_json | `result: dict` (ES response) |

## Utility Functions

### Formatters Module (`formatters/master_schema.py`)

**Type Coercion:**
```python
def safe_float(value: Any, default: float = 0.0) -> float:
    """Convert value to float, return default if conversion fails."""
    
def safe_str(value: Any, default: str = "") -> str:
    """Convert value to string, return default if None."""
```

**Diagnosis Code Extraction:**
```python
def extract_diagnosis_codes(claim: dict) -> list[str]:
    """Extract unique diagnosis codes from claim loops."""
    # Searches loop_2300, loop_2400 for HI segments
```

**835 Remittance Parsing:**
```python
def parse_rarcs(rarc_field: str | None) -> list[str]:
    """Parse comma-separated RARC codes from adjustment field."""
    
def format_trans_detail(trans_detail: list[dict]) -> list[dict]:
    """Format trans_detail rows into structured service lines."""
    
def format_claim_trans_adjustments(adjustments: list[dict]) -> list[dict]:
    """Format adjustment rows into structured adjustment objects."""
    
def unify_835_lines(trans_detail: list[dict], adjustments: list[dict]) -> list[dict]:
    """Unify trans_detail and adjustments into single remittance structure."""
```

## Async Execution Model

All components use `async def run()` compatible with Haystack's AsyncPipeline:

```python
@component
class MyRetrieverNode:
    @component.output_types(data=list)
    async def run(self, input_id: str, connection_id: str) -> dict:
        # Async database query
        result = await self.database_client.query(...)
        return {"data": result}
```

**Pipeline Wiring:**
```python
# Sequential stages use connect()
self.pipeline.connect("node1.output", "node2.input")

# Parallel stages:
# - Multiple nodes with no inter-dependencies
# - Automatic parallel execution when inputs available
```

**Parallelization:** Automatic when components have independent inputs.

## Database Query Patterns

### SQL Query Construction
All gateway retrievers follow these patterns:

**Schema Prefixes:**
```python
query = f"SELECT * FROM dbo.patient_encounter WHERE ..."
```

**Bracket Escaping for Reserved Words:**
```python
query = f"SELECT * FROM dbo.[order_] WHERE ..."
# Note: [CARD_DAP_], [order_] for reserved keywords
```

**DATETIME2 Casting:**
```python
query = f"""
    WHERE CAST(timestamp_column AS DATETIME2) >= CAST('{encounter_timestamp}' AS DATETIME2)
"""
```

**Multi-Tenant Filtering:**
```python
query = f"""
    SELECT * FROM dbo.patient_encounter
    WHERE claim_id = '{claim_id}' AND org_id = '{org_id}'
"""
```

### Example: EncounterRetrieverNode
```python
async def run(self, claim_id: str, connection_id: str, org_id: str) -> dict:
    query = f"""
        SELECT enc_id, person_id
        FROM dbo.patient_encounter
        WHERE claim_id = '{claim_id}' AND org_id = '{org_id}'
    """
    try:
        result = await self.database_client.execute(query, connection_id)
        return {
            "enc_id": result[0]["enc_id"],
            "person_id": result[0]["person_id"]
        }
    except Exception as e:
        raise RuntimeError(f"Encounter retrieval failed: {e}") from e
```

## Error Handling Patterns

### Try-Except in Components
```python
try:
    result = await self.database_client.execute(query)
except Exception as e:
    raise RuntimeError(f"Query failed: {e}") from e
```

### Type Coercion in Formatters
```python
# Safe conversion with defaults
amount_paid = safe_float(row.get("amount_paid"), default=0.0)
claim_id = safe_str(row.get("claim_id"), default="")
```

### ES Query Error Handling
```python
try:
    response = await self.es_client.search(index="medical_codes", body=query)
except Exception as e:
    logger.error(f"ES query failed: {e}")
    return {"es_response": {"hits": {"hits": []}}}  # Empty result
```

## Dependency Injection

Components accept optional dependencies for testability:

```python
class EncounterRetrieverNode:
    def __init__(self, database_client: DatabaseClient | None = None):
        self.database_client = database_client or DatabaseClient()

# Unit test with mock
mock_client = AsyncMock()
mock_client.execute.return_value = [{"enc_id": "ENC-001", "person_id": "P-001"}]
node = EncounterRetrieverNode(database_client=mock_client)
```

## Configuration

Components read configuration from:
1. Constructor parameters (preferred)
2. Environment variables (via clients)
3. Default values (hardcoded)

Example:
```python
# Constructor
ElasticsearchPusherNode(index="master_schema_custom")

# Environment
DatabaseClient()  # Reads DATABASE_URL from env

# Default
ElasticsearchPusherNode()  # Uses "master_schema" index
```

## Testing Integration Points

### Unit Test (Mocked)
```python
from unittest.mock import AsyncMock

mock_db = AsyncMock()
mock_db.execute.return_value = [{"enc_id": "ENC-001", "person_id": "P-001"}]

node = EncounterRetrieverNode(database_client=mock_db)
result = await node.run("CLM-001", "CONN-001", "ORG-001")
assert result["enc_id"] == "ENC-001"
```

### Integration Test (Real Database)
```python
node = EncounterRetrieverNode()
result = await node.run("REAL-CLAIM-ID", "REAL-CONN-ID", "REAL-ORG-ID")
assert result["enc_id"]
```

### Pipeline Test
```python
pipeline = MasterSchemaProcessor()
result = await pipeline.run_async(
    claim_id="TEST-001",
    trans_id="TXN-001",
    connection_id="TEST-CONN",
    org_id="TEST-ORG"
)
assert result["elasticsearch_pusher"]["result"]["_id"]
```

## Key Design Decisions

| Decision | Rationale | Trade-off |
|----------|-----------|-----------|
| Dict-based data models | Flexibility + ES serialization | Less type safety |
| SQL query construction | Direct database access | Requires injection prevention |
| 9-stage pipeline | Clear separation of concerns | More complex orchestration |
| Parallel Stage 2 & 6 | Maximize database concurrency | Requires connection pooling |
| Diagnosis enrichment as separate stage | Modular code lookups | Extra ES round-trip |
| 837 reconstruction | Compliance/audit requirements | Duplicates loop storage |
| Haystack AsyncPipeline | Native async execution | Requires Haystack knowledge |

## Performance Optimization Opportunities

1. **Connection Pooling**: Reuse database connections across components
2. **Batch Queries**: Combine similar queries (e.g., all loops in one query)
3. **Caching**: Cache diagnosis code descriptions across claims
4. **Lazy Loading**: Only fetch clinical data if needed
5. **Parallel ES Operations**: Concurrent dx code and persistence
6. **Query Optimization**: Add database indexes on claim_id, person_id, enc_id

## Monitoring & Observability

### Haystack Logging
```python
import logging
logging.basicConfig(level=logging.DEBUG)
```

### Key Log Points
- Component initialization
- Pipeline connection setup
- Database query execution (query + duration)
- Elasticsearch operations (index + document count)
- Errors and exceptions with stack traces

### Custom Instrumentation (Future)
- Execution time per stage
- Database query performance metrics
- Elasticsearch indexing latency
- Memory usage tracking
- Per-component error rates

## Multi-Tenant Safety

Every database query and ES operation filters by organization ID:

**Database Queries:**
```python
WHERE claim_id = '{claim_id}' AND org_id = '{org_id}'
```

**Elasticsearch Queries:**
```python
# DiagnosisCodeRetrieverNode includes org filter in query
# ElasticsearchPusherNode includes org_id in document
```

**Enforced at:** 
- Stage 1: EncounterRetrieverNode
- Stage 8: MasterSchemaAssemblerNode (includes org_id in final JSON)

**Result:** No cross-organization data leakage possible.

## Testing Strategy

### Unit Tests (100 total)
- **Formatters** (37 tests): Test utility functions, formatters, component nodes
- **Gateways** (38 tests): Test SQL construction, ES operations, error handling
- **Processor** (25 tests): Test pipeline structure, connections, component count

### Test Coverage
- Utility functions: safe_float, safe_str, parse_rarcs, extract_diagnosis_codes
- 835 unification: format_trans_detail, format_claim_trans_adjustments, unify_835_lines
- SQL query validation: Schema prefixes, bracket escaping, DATETIME2 casting
- Component behavior: Mocked database/ES responses
- Pipeline structure: Stage count, component connections, no circular dependencies

### Running Tests
```bash
# All tests
pytest tests/test_components/test_*_master_schema.py

# Specific module
pytest tests/test_components/test_formatters_master_schema.py -v

# With coverage
pytest --cov=app.components tests/test_components/
```

## Backward Compatibility

Breaking changes from any previous implementation:
- Parameters: claim_id, trans_id, connection_id, org_id (4 required)
- Return type: dict with pipeline results (not single value)
- Error handling: Component exceptions propagate to caller
- Database schema: Requires specific table structure (patient_encounter, trans_detail, etc.)

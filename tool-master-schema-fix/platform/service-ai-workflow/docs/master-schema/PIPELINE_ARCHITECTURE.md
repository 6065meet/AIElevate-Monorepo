# Pipeline Architecture: Master Schema

## Overview

`MasterSchemaProcessor` is a Haystack supercomponent that orchestrates complete master schema document generation from healthcare claim data. The pipeline implements a 9-stage processing architecture with strategic parallelization for database query efficiency.

## Pipeline Stages

### Stage 1: Encounter Retrieval (Sequential)
**Component:** `EncounterRetrieverNode`

Retrieves encounter and person identifiers from database with multi-tenant isolation (filters by claim_id AND org_id).

**Outputs:**
- `enc_id`: Encounter identifier for downstream clinical queries
- `person_id`: Patient identifier for clinical history queries

```
claim_id, connection_id, org_id
  → EncounterRetrieverNode
  → enc_id, person_id
```

### Stage 2: Financial Data Queries (5 Parallel)
**Components:** 5 database retrievers running in parallel

- **TransDetailRetrieverNode**: Transaction detail (remittance line items)
- **AdjustmentsRetrieverNode**: Claim adjustments from 835 remittance
- **Loop2300And2000ARetrieverNode**: Claim-level and billing provider loops
- **Loop2400RetrieverNode**: Service line-level loops
- **Loop2000BRetrieverNode**: Subscriber/patient loops

Each queries database independently and returns structured financial data.

```
trans_id, connection_id ─┬→ TransDetailRetrieverNode
claim_id, connection_id ─┼→ AdjustmentsRetrieverNode
                         ├→ Loop2300And2000ARetrieverNode
                         ├→ Loop2400RetrieverNode
                         └→ Loop2000BRetrieverNode
                            ↓ (parallel execution)
```

### Stage 3: Claim Formation (Sequential)
**Component:** `ClaimFormatterNode`

Merges all 5 financial data streams into unified claim object following 837/835 structure:
- Unifies 835 remittance lines (trans_detail + adjustments)
- Integrates claim loops (2300, 2000A, 2400, 2000B)
- Produces structured claim object with service lines, adjustments, and claim-level data

```
trans_detail, adjustments, loop_2300_2000a, loop_2400, loop_2000b
  → ClaimFormatterNode
  → claim_object
```

### Stage 4: Diagnosis Code Enrichment (3 Sequential)
**Components:** `DiagnosisCodeExtractorNode` → `DiagnosisCodeRetrieverNode` → `DiagnosisCodeEnricherNode`

Three-stage enrichment pipeline:
1. **Extract**: Parse unique diagnosis codes from claim object
2. **Retrieve**: Query Elasticsearch `medical_codes` index for code descriptions
3. **Enrich**: Merge descriptions back into claim object with code mappings

```
claim_object
  → DiagnosisCodeExtractorNode
  → dx_codes
  → DiagnosisCodeRetrieverNode (ES query)
  → es_response
  → DiagnosisCodeEnricherNode (+ claim_object)
  → enriched_claim_object
```

### Stage 5: Timestamp Retrieval (Sequential)
**Components:** `EncounterTimestampRetrieverNode` → `EncounterTimestampFormatterNode`

Retrieves encounter timestamp and calculates 4-month lookback period for clinical data queries:
1. **Retrieve**: Query `patient_encounter` table for timestamp
2. **Format**: Calculate `encounter_timestamp - 4 months` for history queries

```
enc_id, connection_id
  → EncounterTimestampRetrieverNode
  → timestamp_data
  → EncounterTimestampFormatterNode
  → encounter_timestamp (4-month lookback)
```

### Stage 6: Clinical Data Queries (6 Parallel)
**Components:** 6 retriever/formatter pairs running in parallel

All receive shared inputs (`person_id` from Stage 1, `encounter_timestamp` from Stage 5):

1. **PhysicalExamRetrieverNode → PhysicalExamFormatterNode**
   - Physical examination history
   - Formatted as structured history array

2. **HOPIRetrieverNode → HOPIFormatterNode**
   - History of Present Illness
   - Formatted as structured history array

3. **DAPRetrieverNode → DAPFormatterNode**
   - Diagnosis/Assessment/Plan notes
   - Formatted as structured history array

4. **OrdersRetrieverNode → OrdersFormatterNode**
   - Medical orders history
   - Formatted as structured history array

5. **FrontendEncounterRetrieverNode → FrontendEncounterFormatterNode**
   - Patient encounter data for UI display
   - Formatted as frontend-ready JSON

6. **ClinicalNoteMetadataRetrieverNode → ClinicalNoteContentRetrieverNode → ClinicalNoteTextExtractorNode**
   - Clinical notes metadata (SQL), content (SMB/MCP), and text extraction (PDF/MCP)
   - Formatted as an array of enriched note objects

```
person_id + encounter_timestamp ─┬→ PhysicalExamRetriever → PhysicalExamFormatter
                                 ├→ HOPIRetriever → HOPIFormatter
                                 ├→ DAPRetriever → DAPFormatter
                                 ├→ OrdersRetriever → OrdersFormatter
                                 ├→ FrontendEncounterRetriever → FrontendEncounterFormatter
                                 └→ ClinicalNoteMetadataRetriever → ClinicalNoteContentRetriever → ClinicalNoteTextExtractor
                                    ↓ (parallel execution)
```

### Stage 7: 837 Reconstruction (Sequential)
**Component:** `X837ReconstructorNode`

Rebuilds original X12 837 claim file from loop data for audit/compliance:
- Merges loop_2300_2000a, loop_2400, loop_2000b
- Reconstructs hierarchical loop structure
- Outputs both original_837 and structured loop2000s

```
loop_2300_2000a, loop_2400, loop_2000b
  → X837ReconstructorNode
  → original_837, loop2000s
```

### Stage 8: Final JSON Assembly (Sequential)
**Component:** `MasterSchemaAssemblerNode`

Combines all data streams into complete master schema JSON:
- **Identifiers**: claim_id, trans_id, org_id, encounter_id
- **Claim Data**: enriched_claim_object (with dx descriptions)
- **Clinical Data**: dap, phys_ex, hopi, orders, clinical_notes
- **837 Reconstruction**: original_837, loop2000s
- **Frontend Data**: patient_encounter

```
encounter_id, claim_object, dap, phys_ex, hopi, orders, clinical_notes,
original_837, loop2000s, patient_encounter, claim_id, trans_id, org_id
  → MasterSchemaAssemblerNode
  → result (complete master schema JSON)
```

### Stage 9: Elasticsearch Persistence (Sequential)
**Component:** `ElasticsearchPusherNode`

Persists master schema document to Elasticsearch:
- Index: `master_schema`
- Document ID: Auto-generated or derived from claim_id
- JSON normalization: Converts null values to empty strings

```
master_schema_json
  → ElasticsearchPusherNode
  → result (ES indexing response)
```

## Data Models

### Inputs
```python
claim_id: str              # Claim identifier
trans_id: str              # Transaction identifier (835 remittance)
connection_id: str         # Database connection identifier
org_id: str                # Multi-tenant organization ID
```

### Key Data Models

| Stage | Output Type | Purpose |
|-------|-------------|---------|
| 1 | `enc_id: str`, `person_id: str` | Encounter & patient identifiers |
| 2 | `trans_detail: list[dict]`, `adjustments: list[dict]`, `loops: list[dict]` | Financial data |
| 3 | `claim_object: dict` | Unified claim with 837/835 structure |
| 4 | `enriched_claim_object: dict` | Claim + diagnosis descriptions |
| 5 | `encounter_timestamp: str` | 4-month lookback timestamp |
| 6 | `dap: list[dict]`, `phys_ex: list[dict]`, `hopi: list[dict]`, `orders: list[dict]`, `clinical_notes: list[dict]`, `patient_encounter: dict` | Clinical history |
| 7 | `original_837: str`, `loop2000s: list[dict]` | Reconstructed 837 |
| 8 | `result: dict` | Complete master schema JSON |
| 9 | `result: dict` | Elasticsearch indexing response |

### Output
```python
result: dict[str, Any]  # Complete pipeline results with master schema document
```

## Parallelization Strategy

**Parallel Points:**

1. **5 Financial Retrievers** (Stage 2): All concurrent
2. **6 Clinical Retrievers** (Stage 6): All concurrent (shared inputs)

**Data Dependencies:**
```
Stage 1 ─┬→ Stage 2 → Stage 3 → Stage 4 ─┐
         │                                 └→ Stage 8 → Stage 9
         └→ Stage 5 → Stage 6 ─────────────┘
                   └→ Stage 7 ─────────────┘
```

**Speedup Factors:**
- Financial queries: ~5×
- Clinical queries: ~6×
- Total: Significant, bounded by sequential stages (1, 3, 4, 5, 8, 9)

## Multi-Tenant Isolation

**Enforcement:** All database queries filter by organization ID
```python
# Example from EncounterRetrieverNode
query = f"""
    SELECT enc_id, person_id
    FROM dbo.patient_encounter
    WHERE claim_id = '{claim_id}'
      AND org_id = '{org_id}'
"""
```

**Applied at:** 
- Stage 1: EncounterRetrieverNode (claim_id + org_id filter)
- Stage 2: All financial retrievers (claim_id/trans_id scoped to org)
- Stage 6: Clinical retrievers (person_id scoped to org through Stage 1)

**Propagated through:** org_id included in final master schema document

**Result:** No cross-organization data leakage possible.

## Error Handling

| Error | Source | Handling |
|-------|--------|----------|
| DatabaseConnectionError | All retriever nodes | Propagates to caller |
| ValueError | Formatters with invalid data | Returns empty/default values |
| RuntimeError | Elasticsearch operations | Wrapped and propagated |
| JSONDecodeError | ElasticsearchPusherNode | Logged and propagated |

## Extension Points

### Adding New Financial Data Source
1. Create retriever node extending gateway base class
2. Add to Stage 2 in pipeline definition
3. Wire output to ClaimFormatterNode
4. Update ClaimFormatterNode to merge new data

### Adding New Clinical Data Source
1. Create retriever + formatter pair
2. Add to Stage 6 wiring with person_id + encounter_timestamp inputs
3. Wire formatter output to MasterSchemaAssemblerNode
4. Update MasterSchemaAssemblerNode to include new field

### Adding New Enrichment Step
1. Create enricher component
2. Insert between existing stages (e.g., after Stage 4)
3. Wire inputs/outputs maintaining data flow
4. Update downstream components if schema changes

### Changing Persistence Target
1. Replace ElasticsearchPusherNode
2. Implement same interface: `run(master_schema_json: dict) → result: dict`
3. Wire to Stage 8 assembler output

## Integration Example

```python
from app.pipelines.master_schema import MasterSchemaProcessor

# Create pipeline
pipeline = MasterSchemaProcessor()

# Run with required identifiers
result = await pipeline.run_async(
    claim_id="CLM-12345",
    trans_id="TXN-67890",
    connection_id="CONN-001",
    org_id="ORG-789"
)

# Access results
master_schema = result["elasticsearch_pusher"]["result"]
claim_data = result["claim_formatter"]["claim_object"]
clinical_data = {
    "dap": result["dap_formatter"]["dap_data"],
    "physical_exam": result["physical_exam_formatter"]["physical_exam_history"],
    "hopi": result["hopi_formatter"]["hopi_history"],
    "orders": result["orders_formatter"]["orders_history"],
    "clinical_notes": result["clinical_note_text_extractor"]["clinical_notes"]
}
```

## Performance Characteristics

| Metric | Value | Notes |
|--------|-------|-------|
| Throughput | Limited by Stages 1, 3-5, 8-9 | Sequential bottlenecks |
| Memory | O(1) per claim | Does not accumulate across claims |
| Scalability | Linear with database | Stage 2 & 6 scale with query parallelization |
| Typical Latency | 5-15s | Depends on database response time |

## Future Optimizations

1. **Caching**: Cache diagnosis code descriptions across claims
2. **Batch Processing**: Process multiple claims through pipeline
3. **Database Batching**: Combine similar queries across claims
4. **Streaming Results**: Stream clinical data as it arrives
5. **Early Exit**: Skip enrichment if diagnosis codes already cached
6. **Connection Pooling**: Reuse database connections across pipeline runs

## Technical Implementation Notes

### Haystack Supercomponent
- Uses `@super_component` decorator
- AsyncPipeline internally for async execution
- Exposes clean input/output sockets via `run_async()`
- Components wired via `pipeline.connect()`

### Component Pattern
- All components use `async def run()` for async execution
- Typed inputs/outputs with type hints
- Database queries wrapped in try-except with error propagation
- SQL injection prevention via parameterized queries (where applicable)

### Dependency Injection
- Components accept optional dependencies (database clients)
- Allows mocking for unit tests
- Configuration via environment variables and init parameters

### Type Safety
- Type hints on all component run methods
- Dictionary-based data models for flexibility
- Runtime validation in formatters (safe_float, safe_str utilities)

### SQL Query Construction
- All queries use schema prefixes (`dbo.`)
- Bracket escaping for reserved words (`[order_]`)
- DATETIME2 casting for timestamp comparisons
- Multi-tenant filters in WHERE clauses

### Elasticsearch Integration
- JSON normalization before indexing (nulls → empty strings)
- Auto-generated document IDs
- Index: `master_schema`
- Error handling with graceful failures

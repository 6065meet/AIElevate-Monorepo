# Master Schema Pipeline

## Quick Start

### What It Does

The `MasterSchemaProcessor` orchestrates complete master schema document generation from healthcare claim data. This pipeline:

1. **Retrieves encounter and person data** from database
2. **Gathers financial details** (trans_detail, adjustments, claim loops) in parallel
3. **Merges financial data** into structured claim object (837/835 format)
4. **Enriches diagnosis codes** with medical descriptions from Elasticsearch
5. **Fetches encounter timestamps** and calculates 4-month lookback period
6. **Queries clinical history** (Physical Exam, HOPI, DAP, Orders) in parallel
7. **Reconstructs original 837** claim file from loop data
8. **Assembles complete JSON** combining all data streams
9. **Persists to Elasticsearch** in master_schema index

### Architecture at a Glance

```
[Stage 1: Encounter Retrieval]
         ↓
[Stage 2: Financial Data - 5 Parallel Queries]
         ↓
[Stage 3: Claim Formation]
         ↓
[Stage 4: Diagnosis Enrichment]
         ↓
[Stage 5: Timestamp Retrieval]
         ↓
[Stage 6: Clinical Data - 5 Parallel Queries]
         ↓
[Stage 7: 837 Reconstruction]
         ↓
[Stage 8: JSON Assembly]
         ↓
[Stage 9: Elasticsearch Persistence]
```

## Usage

```python
from app.components.processors.master_schema import MasterSchemaProcessor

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
```

## Documentation

- **[PIPELINE_ARCHITECTURE.md](PIPELINE_ARCHITECTURE.md)**: Detailed 9-stage architecture, data flow, parallelization strategy
- **[CODE_STRUCTURE.md](CODE_STRUCTURE.md)**: File organization, component hierarchy, data models

## Key Features

### Multi-Tenant Safe
All database queries and Elasticsearch operations filter by `org_id` to prevent cross-organization data leakage.

### Strategic Parallelization
- **Stage 2**: 5 financial data queries execute concurrently
- **Stage 6**: 5 clinical data queries execute concurrently
- **Overall**: Significant speedup while respecting data dependencies

### Haystack Supercomponent
- Clean input/output interface
- Async execution throughout
- Modular component architecture
- Type-safe with Pydantic models

## File Structure

```
app/
├── components/
│   ├── gateways/
│   │   └── master_schema.py          # Database & ES retrievers/pushers
│   ├── formatters/
│   │   └── master_schema.py          # Data transformation & formatting
│   └── processors/
│       └── master-schema/
│           └── master_schema.py      # ⭐ Main orchestrator
└── tests/
    └── test_components/
        ├── test_formatters_master_schema.py     # 37 tests
        ├── test_gateways_master_schema.py       # 38 tests
        └── test_processors_master_schema.py     # 25 tests
```

## Design Highlights

### 1. Three-Layer Architecture
- **Gateways**: Database/ES access (13 retriever nodes, 1 pusher)
- **Formatters**: Data transformation (11 formatter/enricher nodes)
- **Processor**: Orchestration (25-component pipeline)

### 2. Data Dependency Management
Pipeline stages enforce proper sequencing:
- Stage 3 waits for all Stage 2 financial queries
- Stage 4 enrichment depends on Stage 3 claim object
- Stage 6 clinical queries need Stage 5 timestamps
- Stage 8 assembly collects all upstream results

### 3. Parallel Execution Patterns
**Financial Data (Stage 2)**: Independent database queries
```
trans_detail_retriever ──┐
adjustments_retriever ───┤
loop_2300_2000a ─────────┼→ claim_formatter
loop_2400 ───────────────┤
loop_2000b ──────────────┘
```

**Clinical Data (Stage 6)**: Shared inputs (person_id, timestamp)
```
person_id + timestamp ─┬→ physical_exam_retriever
                       ├→ hopi_retriever
                       ├→ dap_retriever
                       ├→ orders_retriever
                       └→ frontend_encounter_retriever
```

### 4. Diagnosis Code Enrichment
Three-stage pipeline within Stage 4:
1. Extract unique dx codes from claim
2. Query Elasticsearch medical_codes index
3. Merge descriptions back into claim object

### 5. 837 Reconstruction
Rebuilds original X12 837 claim file from loop tables for audit/compliance purposes.

## Next Steps

1. **Run Pipeline**: See usage example above
2. **Read Architecture**: Understand [9-stage data flow](PIPELINE_ARCHITECTURE.md)
3. **Explore Code**: Review [component structure](CODE_STRUCTURE.md)
4. **Extend Pipeline**: Add new clinical data source or enrichment stage

## Extension Examples

### Add New Clinical Data Source
```python
# 1. Create gateway retriever
class NewDataRetrieverNode: ...

# 2. Create formatter
class NewDataFormatterNode: ...

# 3. Add to Stage 6 in master_schema.py
self.pipeline.add_component("new_data_retriever", NewDataRetrieverNode())
self.pipeline.add_component("new_data_formatter", NewDataFormatterNode())

# 4. Wire to assembler
self.pipeline.connect(
    "new_data_formatter.output",
    "master_schema_assembler.new_field"
)
```

### Add New Enrichment Step
```python
# Insert after Stage 4 diagnosis enrichment
self.pipeline.add_component("cpt_enricher", CPTEnricherNode())
self.pipeline.connect(
    "dx_code_enricher.enriched_claim_object",
    "cpt_enricher.claim_object"
)
```

### Change Persistence Target
```python
# Replace ElasticsearchPusherNode with different sink
self.pipeline.add_component("s3_pusher", S3PusherNode())
self.pipeline.connect(
    "master_schema_assembler.result",
    "s3_pusher.json_data"
)
```

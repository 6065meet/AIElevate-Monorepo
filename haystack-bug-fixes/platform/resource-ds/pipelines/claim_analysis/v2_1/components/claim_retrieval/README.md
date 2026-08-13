# ClaimRetrieval Component

**Type**: Data Fetching  
**Status**: ✅ Complete

## Overview

The ClaimRetrieval component fetches claim data from Elasticsearch and builds a standardized working memory structure for downstream components.

## Purpose

This component is the entry point for the claim analysis pipeline. It retrieves raw claim data from Elasticsearch and transforms it into a clean working memory format that all subsequent components consume.

## Input

- **claim_id_number** (str): Business claim identifier (e.g., "2407217")

## Output

- **working_memory** (Dict): Structured claim data containing:
  - `service_lines`: Array of service lines with submission/remittance data
  - `dap`: Diagnosis/Assessment/Plan clinical data
  - `orders`: Clinical orders data
  - `phys_ex`: Physical exam history
  - `hopi`: History of present illness
  - `procedures`: Unique CPT codes with descriptions
  - `loop2000s`: Loop 2000s data from 837
  - `original_837`: Original 837 claim data
  - `person_id`: Patient person ID
  - `practice_id`: Practice ID
  - `claim_id_nbr`: Claim ID number
  - `service_date`: Service date

- **es_doc_id** (str): Elasticsearch document ID
- **error** (Optional[str]): None if successful, error message otherwise

## Configuration

```python
ClaimRetrieval(
    es_host=None,           # Default from ES_HOST env var
    es_user=None,           # Default from ES_USER env var
    es_password=None,       # Default from ES_PASSWORD env var
    baseline_index=None,    # Default from BASELINE_INDEX env var
)
```

## Usage

```python
from components.claim_retrieval import ClaimRetrieval

retrieval = ClaimRetrieval()
result = retrieval.run(claim_id_number="2407217")

if not result["error"]:
    working_memory = result["working_memory"]
    print(f"Fetched claim with {len(working_memory['service_lines'])} service lines")
```

## Key Behaviors

1. **Elasticsearch Query**: Queries by `claim.claimIdNumber` (business claim number)
2. **Working Memory Construction**: Builds standardized data structure for downstream components
3. **Code Descriptions**: Service line code descriptions come directly from baseline index

## Dependencies

- **Elasticsearch**: claim index (baseline_index)
- **Environment Variables**:
  - `ES_HOST`: Elasticsearch endpoint
  - `ES_USER`: ES username
  - `ES_PASSWORD`: ES password
  - `BASELINE_INDEX`: Index name for claims

## Error Handling

- Returns error if claim not found in Elasticsearch
- Logs exceptions with full stack trace
- Returns structured error dict (doesn't crash pipeline)

## Example Output

```json
{
  "working_memory": {
    "service_lines": [...],
    "dap": "Patient diagnosed with...",
    "orders": "Ordered duplex scan...",
    "hopi": "Patient presents with...",
    "procedures": ["93880 - Duplex scan of extracranial arteries"],
    "claim_id_nbr": "2407217",
    "service_date": "2024-01-15"
  },
  "es_doc_id": "abc123-def456",
  "error": null
}
```

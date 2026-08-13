# Policy Ingestion Pipeline (V2)

> **Status**: Ready for Integration
>
> **Type**: Data Enrichment

This pipeline is the "Runner" application for the Policy Ingestion process. It orchestrates the flow of data between Elasticsearch and the `PolicyIngestionComponent`.

## Pipeline Logic (`main.py`)

The `main.py` script serves as the entry point and executes the following workflow:

1.  **Initialization**:
    - Connects to the Elasticsearch cluster using provided credentials.
    - Instantiates the `PolicyIngestionComponent`.
    - **Warm-up**: Calls `component.warm_up()` to pre-fetch generic Plan and Payer data into memory, reducing API latency during processing.

2.  **Data Scanning (`scan`)**:
    - Uses Elasticsearch's `helpers.scan` to efficiently iterate over *all* documents in the `BASELINE_INDEX`.
    - This approach is memory-efficient and suitable for processing millions of documents.

3.  **Processing Loop**:
    - For each document:
        - Extracts `doc_id` and `_source`.
        - Invokes `component.run(doc_id, source)`.
        - The Component performs the heavy lifting: Plan mapping, Context extraction, and Policy Scoring (see [Component README](components/policy_ingestion/README.md) for scoring details).

4.  **Persistence (`update_document`)**:
    - If policies are found, the script constructs a partial update structure.
    - Writes the results to the `policy_bot_enrichment` field of the original document.
    - Sets a timestamp `policy_bot_enrichment_timestamp` to mark freshness.

## Architecture Diagram

```mermaid
flowchart TB
    subgraph Storage
        ES[(Elasticsearch)]
    end

    subgraph Runner["Pipeline Runner (main.py)"]
        Loop[Scan Loop]
        Write[Update Document]
    end

    subgraph Logic["Business Logic"]
        PIC[PolicyIngestionComponent]
        Scorer[PolicyPickerService]
    end

    subgraph External
        PB[PolicyBot API]
    end

    ES -->|"1. Yield Doc"| Loop
    Loop -->|"2. Process"| PIC
    PIC -->|"3. Score & Select"| Scorer
    Scorer -.->|"Metadata"| PB
    PIC -->|"4. Result"| Write
    Write -->|"5. Persist"| ES
```

## Environment Variables

The following environment variables are **Required** for the pipeline to operate.

| Variable | Description | Required | Notes |
|----------|-------------|----------|-------|
| `ES_HOST` | Elasticsearch host URL | **Yes** | Defaults to `https://localhost:9200` if unset, but explicitly required for production. |
| `ES_USER` | Elasticsearch username | **Yes** | Required for authenticated clusters. |
| `ES_PASSWORD` | Elasticsearch password | **Yes** | Required for authenticated clusters. |
| `BASELINE_INDEX` | Index to scan | **Yes** | Defaults to `dm_master_schema` if unset. |
| `POLICYBOT_API_KEY` | API Key for PolicyBot | **Yes** | Required by the inner Component. |
| `POLICYBOT_BASE_URL` | PolicyBot API URL | **Yes** | Required by the inner Component. |

## Quick Start

### 1. Setup Environment
Ensure your `.env` file is configured:

```bash
ES_HOST=https://es-cluster.example.com:9200
ES_USER=admin
ES_PASSWORD=secret
BASELINE_INDEX=claims_v2
POLICYBOT_API_KEY=pb_live_...
POLICYBOT_BASE_URL=https://api.policybot.io/v1
```

### 2. Run the Pipeline

```bash
# Navigate to the pipeline directory
cd data_collection/v2

# Execute the runner
python3 main.py
```

### 3. Verification
The script will generate an `updated_docs.json` file listing all Document IDs that were successfully enriched. You can query Elasticsearch to verify the data:

```json
GET /claims_v2/_doc/<doc_id>
{
  "_source": {
    "policy_bot_enrichment": [
      {
        "cpt": "99213",
        "relevant_policies": [...]
      }
    ]
  }
}
```
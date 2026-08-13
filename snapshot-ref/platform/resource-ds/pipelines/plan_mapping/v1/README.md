# Plan Mapping Pipeline (v1)

> **Status**: Ready for Integration
>
> **Research Owner**: Gemini Agent / Senior Data Scientist
>
> **Platform Contact**: [Name, if assigned]

The Plan Mapping pipeline (CAR Engine) identifies the correct PolicyBot plan ID for raw plan names extracted from claims systems. It uses a hybrid approach of LLM-augmented semantic search and rule-based regex matching against a curated corpus.

## Quick Start

### What It Does

This pipeline takes a raw plan name, payer ID, and insurance type code and maps it to a canonical `plan_id` in the PolicyBot master database. It first checks a cache for previous mappings to ensure sub-millisecond response times for known plans. For unknown plans, it uses an LLM to expand the query semantics and generate regex patterns, then performs a hybrid search in Elasticsearch.

### Pipeline Architecture

```mermaid
flowchart TB
    subgraph Input["Pipeline Input"]
        I1["raw_plan_name: str"]
        I2["payer_number_id: str"]
        I3["insurance_type_code: str"]
    end

    subgraph Stage1["Stage 1: Cache Lookup"]
        A[MappingCache]
    end

    subgraph Stage2["Stage 2: Query Augmentation"]
        B[QueryAugmentor]
    end

    subgraph Stage3["Stage 3: Hybrid Retrieval"]
        C[CARRetriever]
    end

    subgraph Stage4["Stage 4: Evaluation"]
        D[MappingEvaluator]
    end

    subgraph Output["Pipeline Output"]
        O1["result: MappingResult"]
    end

    I1 & I2 & I3 --> A
    A -- "miss" --> B
    B -- "augmented_query" --> C
    A -- "miss" --> C
    C -- "documents" --> D
    A -- "miss" --> D
    
    A -- "hit" --> O1
    D -- "result" --> O1

    style A fill:#fff3e0
    style B fill:#e3f2fd
    style C fill:#e3f2fd
    style D fill:#e8f5e9
```

### Components Overview

| Component | Type | Description | Docs |
|-----------|------|-------------|------|
| `MappingCache` | Gateway | Checks Elasticsearch for existing mappings | [README](components/mapping_cache/README.md) |
| `QueryAugmentor` | LLM Agent | Expands query semantics and generates regex | [README](components/query_augmentor/README.md) |
| `CARRetriever` | Gateway | Performs BM25 + Regex hybrid search in ES | [README](components/car_retriever/README.md) |
| `MappingEvaluator` | Processor | Applies thresholds and determines final status | [README](components/mapping_evaluator/README.md) |

### Data Flow

```mermaid
flowchart LR
    subgraph Models["Data Models"]
        M1[Raw Input]
        M2[MappingResult (Cache)]
        M3[AugmentedQuery]
        M4[List of Documents]
        M5[MappingResult (Final)]
    end

    M1 -->|"MappingCache (Lookup)"| M2
    M1 -->|"QueryAugmentor"| M3
    M3 -->|"CARRetriever"| M4
    M4 -->|"MappingEvaluator"| M5
```

## Detailed Architecture

### Stage 1: Cache Lookup
**Purpose**: Avoid expensive LLM calls and DB searches for known plans.
**Logic**: Normalizes the raw plan name (lowercase, remove special chars) and checks the `plan_mappings` index.

### Stage 2: Query Augmentation
**Purpose**: Use LLM reasoning to "understand" messy or abbreviated plan names.
**Logic**: Generates a definition, expanded keywords (e.g., "MCR" -> "Medicare"), and a positive/negative regex pattern.

### Stage 3: Hybrid Retrieval
**Purpose**: Find the best candidates in the master corpus.
**Logic**: Performs a `bool` query in Elasticsearch with a 70% weight on semantic match and 30% on regex match against the `doc_text` field.

### Stage 4: Evaluation
**Purpose**: Decide if the top match is reliable.
**Logic**: Compares the top ES score against a confidence threshold. Marks as `NEEDS_REVIEW` if below threshold.

## Environment Setup

### Required Environment Variables

| Variable | Description | Used By | Required |
|----------|-------------|---------|----------|
| `ES_HOST` | Elasticsearch host URL | Cache, Retriever | Yes |
| `ES_USER` | Elasticsearch username | Cache, Retriever | No (local) |
| `ES_PASSWORD` | Elasticsearch password | Cache, Retriever | No (local) |
| `QWEN3_BASE_URL` | LLM service endpoint | Augmentor | Yes |
| `QWEN3_API_KEY` | LLM service authentication | Augmentor | Yes |

## Usage

### Full Pipeline

```python
from pipelines.plan_mapping.v1.main import PlanMappingPipeline

pipeline = PlanMappingPipeline()

# Run for a single plan
result = pipeline.run(
    raw_plan_name="Aetna Medicare",
    payer_number_id="12345",
    insurance_type_code="MC"
)

print(f"Matched: {result.plan_name} (ID: {result.plan_id})")
print(f"Status: {result.status}, Cached: {result.cached}")
```

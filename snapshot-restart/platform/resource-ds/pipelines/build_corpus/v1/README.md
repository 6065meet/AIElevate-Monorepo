# Build Corpus Pipeline (v1)

> **Status**: Production-Ready / Refactored
>
> **Research Owner**: Gemini Agent / AI Platform Team
>
> **Platform Contact**: [Name, if assigned]

The Build Corpus pipeline automates the generation and indexing of a semantically enriched insurance plan database. It fetches raw plan data from PolicyBot, uses an LLM to generate descriptive metadata, and indexes the results into Elasticsearch for high-precision retrieval.

## Quick Start

### What It Does

This pipeline builds the "Ground Truth" corpus used by the Plan Mapping (CAR Engine) pipeline. By augmenting simple plan names with detailed descriptions, keywords, and categories, it enables the CAR Engine to perform more accurate semantic and regex-based matches.

### Pipeline Architecture

```mermaid
flowchart TB
    subgraph Stage1["Stage 1: Data Acquisition"]
        A[PlanFetcher]
    end

    subgraph Stage2["Stage 2: LLM Augmentation"]
        B[CorpusAugmentor]
    end

    subgraph Stage3["Stage 3: Search Indexing"]
        C[CorpusIndexer]
    end

    A -- "plans: List[RawPlan]" --> B
    B -- "augmented_plans: List[AugmentedPlan]" --> C
    
    C -- "result: IndexingResult" --> Output
```

### Components Overview

| Component | Type | Description |
|-----------|------|-------------|
| `PlanFetcher` | Gateway | Retrieves raw plan data from PolicyBot source |
| `CorpusAugmentor` | LLM Agent | Uses LLM to generate descriptions, keywords, and categories |
| `CorpusIndexer` | Storage | Bulk indexes the augmented plans into Elasticsearch |

### Data Models

The pipeline uses strictly typed Pydantic models for data flow, ensuring consistency and ease of testing.

- **`RawPlan`**: The initial plan data fetched from the source.
- **`AugmentedPlan`**: The plan data combined with LLM-generated semantic metadata.
- **`IndexingResult`**: A summary of the indexing operation (count, status, failures).

## Detailed Architecture

### Stage 1: Plan Fetching
**Purpose**: Collect raw insurance plan names and associated payer information.
**Logic**: Connects to the PolicyBot data source (e.g., via `PolicyBotInput`) and maps raw fields to a standard `RawPlan` model.

### Stage 2: Semantic Augmentation
**Purpose**: Enrich simple plan names with deep semantic meaning.
**Logic**: For each plan, an LLM (Qwen-3 or similar) is prompted to provide a detailed description and a list of alternative names/keywords. This "expansion" allows for better matching against abbreviated or messy real-world claim data.

### Stage 3: Bulk Indexing
**Purpose**: Prepare the data for fast retrieval.
**Logic**: Creates a specific Elasticsearch index (`policybot_plan_augmented_corpus`) with optimized mappings for both keyword and full-text search. Documents are processed in batches for efficiency.

## Environment Setup

### Required Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `ES_HOST` | Elasticsearch host URL | Yes |
| `ES_USER` | Elasticsearch username | No (local) |
| `ES_PASSWORD` | Elasticsearch password | No (local) |
| `QWEN3_BASE_URL` | LLM service endpoint | Yes |
| `QWEN3_API_KEY` | LLM service authentication | Yes |

## Usage

### Running the Pipeline

```python
from build_corpus.v1.main import BuildCorpusPipeline

# Initialize the pipeline
# fetch_limit: Number of plans to process
# recreate_index: If True, it will wipe existing data and start fresh
pipeline = BuildCorpusPipeline(fetch_limit=1000, recreate_index=True)

# Execute the pipeline
results = pipeline.run()

# Access indexing stats
indexing_stats = results["indexer"]["result"]
print(f"Total Indexed: {indexing_stats.indexed_count}")
```

# ICD-10 Data Collection & Indexing Pipeline (v1)

> **Status**: Implementation in Progress
>
> **Research Owner**: [Name]
>
> **Platform Contact**: [Name, if assigned]

This pipeline automates the collection, parsing, and indexing of ICD-10-CM Fiscal Year releases into Elasticsearch. It uses a three-index model (Codes, Notes, Rules) to support fast, deterministic denial analysis.

## Quick Start

### What It Does

This pipeline downloads the official ICD-10-CM Tabular List XML from the CDC, parses it into structured data models, derives deterministic coding rules (like 7th character requirements), and indexes everything into Elasticsearch with FY-specific indices and `_current` aliases.

### Pipeline Architecture

```mermaid
flowchart TB
    subgraph Input["Pipeline Input"]
        I1["fy: str"]
        I2["force_refresh: bool"]
    end

    subgraph Stage1["Stage 1: Data Acquisition"]
        A[AcquireReleaseComponent]
    end

    subgraph Stage2["Stage 2: Parsing"]
        B[TabularParserComponent]
    end

    subgraph Stage3["Stage 3: Rule Derivation"]
        C[RuleDeriverComponent]
    end

    subgraph Stage4["Stage 4: Indexing"]
        D[ESIndexerComponent]
    end

    subgraph Output["Pipeline Output"]
        O1["PipelineOutput"]
    end

    I1 --> A
    I2 --> A
    A -->|"release_path"| B
    B -->|"codes, notes"| C
    B -->|"codes, notes"| D
    C -->|"rules"| D
    D --> O1
```

## Usage

### Full Pipeline

```python
from icd_10_data_collection.v1 import (
    AcquireReleaseComponent,
    TabularParserComponent,
    RuleDeriverComponent,
    ESIndexerComponent,
    PipelineInput
)
from haystack import Pipeline

# Build pipeline
pipeline = Pipeline()
pipeline.add_component("acquire", AcquireReleaseComponent())
pipeline.add_component("parse", TabularParserComponent())
pipeline.add_component("derive", RuleDeriverComponent())
pipeline.add_component("index", ESIndexerComponent())

# Wire connections
pipeline.connect("acquire.release_path", "parse.release_path")
pipeline.connect("acquire.fy", "parse.fy")
pipeline.connect("parse.codes", "derive.codes")
pipeline.connect("parse.notes", "derive.notes")
pipeline.connect("parse.fy", "derive.fy")
pipeline.connect("parse.codes", "index.codes")
pipeline.connect("parse.notes", "index.notes")
pipeline.connect("derive.rules", "index.rules")
pipeline.connect("derive.fy", "index.fy")

# Run
input_data = PipelineInput(fy="2026")
result = await pipeline.run_async({
    "acquire": {"fy": input_data.fy, "force_refresh": input_data.force_refresh}
})
```

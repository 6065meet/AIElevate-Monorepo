# [Pipeline Name]

> **Status**: Draft | In Review | Ready for Integration | Integrated
>
> **Research Owner**: [Name]
>
> **Platform Contact**: [Name, if assigned]

Brief description of what this pipeline does and the business problem it solves.

## Quick Start

### What It Does

Summarize the pipeline's purpose in 2-3 sentences. What input does it take? What output does it produce? What decision or action does it enable?

### Pipeline Architecture

```mermaid
flowchart TB
    subgraph Input["Pipeline Input"]
        I1["input_data: InputModel"]
    end

    subgraph Stage1["Stage 1: Data Retrieval"]
        A[DataGateway]
    end

    subgraph Stage2["Stage 2: Processing"]
        B[TransformComponent]
        C[AnalyzerComponent]
    end

    subgraph Stage3["Stage 3: Evaluation"]
        D[EvaluatorComponent]
    end

    subgraph Stage4["Stage 4: Output"]
        E[FormatterComponent]
        F[PersistenceGateway]
    end

    subgraph Output["Pipeline Output"]
        O1["result: OutputModel"]
    end

    I1 --> A
    A -->|"raw_data"| B
    B -->|"transformed"| C
    C -->|"analysis"| D
    D -->|"evaluation"| E
    E -->|"formatted"| F
    F --> O1

    style A fill:#fff3e0
    style B fill:#e3f2fd
    style C fill:#e3f2fd
    style D fill:#e8f5e9
    style E fill:#fce4ec
    style F fill:#fff3e0
```

### Components Overview

| Component | Type | Description | Docs |
|-----------|------|-------------|------|
| `DataGateway` | Gateway | Retrieves data from external source | [README](components/data_gateway/README.md) |
| `TransformComponent` | Processor | Transforms raw data into working format | [README](components/transform/README.md) |
| `AnalyzerComponent` | LLM Agent | Analyzes data using LLM | [README](components/analyzer/README.md) |
| `EvaluatorComponent` | Processor | Evaluates analysis results | [README](components/evaluator/README.md) |
| `FormatterComponent` | Formatter | Formats output for downstream | [README](components/formatter/README.md) |
| `PersistenceGateway` | Gateway | Persists results to data store | [README](components/persistence/README.md) |

### Data Flow

```mermaid
flowchart LR
    subgraph Models["Data Models"]
        M1[InputModel]
        M2[RawDataModel]
        M3[TransformedModel]
        M4[AnalysisModel]
        M5[EvaluationModel]
        M6[OutputModel]
    end

    M1 -->|"DataGateway"| M2
    M2 -->|"TransformComponent"| M3
    M3 -->|"AnalyzerComponent"| M4
    M4 -->|"EvaluatorComponent"| M5
    M5 -->|"FormatterComponent"| M6
```

## Detailed Architecture

### Stage Breakdown

#### Stage 1: Data Retrieval

```mermaid
flowchart LR
    Input["input_id: str"] --> DG[DataGateway]
    DG -->|"Calls external API"| API[(External API)]
    API --> DG
    DG --> Output["raw_data: RawDataModel"]
```

**Purpose**: Fetch the raw data needed for processing.

**Error handling**: Returns empty model with error flag if API unavailable.

#### Stage 2: Processing

```mermaid
flowchart LR
    subgraph Transform
        T1["raw_data"] --> T2[TransformComponent]
        T2 --> T3["transformed"]
    end

    subgraph Analyze
        T3 --> A1[AnalyzerComponent]
        A1 -->|"LLM call"| LLM[(LLM Service)]
        LLM --> A1
        A1 --> A2["analysis"]
    end
```

**Purpose**: Transform data and perform LLM-based analysis.

**Parallelization**: None (sequential dependency).

#### Stage 3: Evaluation

```mermaid
flowchart TD
    Input["analysis: AnalysisModel"] --> E[EvaluatorComponent]

    E --> Check{Has required data?}
    Check -->|Yes| Process[Apply evaluation rules]
    Check -->|No| Default[Return uncertain result]

    Process --> Output["evaluation: EvaluationModel"]
    Default --> Output
```

**Purpose**: Apply business logic to determine outcomes.

**Confidence scoring**: Based on data completeness and rule matching.

#### Stage 4: Output

```mermaid
flowchart LR
    subgraph Format
        F1["evaluation"] --> F2[FormatterComponent]
        F2 --> F3["formatted"]
    end

    subgraph Persist
        F3 --> P1[PersistenceGateway]
        P1 -->|"Write"| DB[(Data Store)]
        P1 --> P2["result"]
    end
```

**Purpose**: Format and persist final results.

## Environment Setup

### Required Environment Variables

| Variable | Description | Used By | Required |
|----------|-------------|---------|----------|
| `DATA_API_KEY` | External data API authentication | DataGateway | Yes |
| `LLM_BASE_URL` | LLM service endpoint | AnalyzerComponent | Yes |
| `LLM_API_KEY` | LLM service authentication | AnalyzerComponent | Yes |
| `DATA_STORE_URL` | Persistence endpoint | PersistenceGateway | Yes |

### Python Dependencies

```
haystack-ai>=2.0.0
pydantic>=2.0.0
requests>=2.28.0
jinja2>=3.0.0
# Add others...
```

## Usage

### Full Pipeline

```python
from haystack import Pipeline
from resource_ds.pipelines.pipeline_name import (
    DataGateway,
    TransformComponent,
    AnalyzerComponent,
    EvaluatorComponent,
    FormatterComponent,
    PersistenceGateway,
)

# Build pipeline
pipeline = Pipeline()
pipeline.add_component("data", DataGateway())
pipeline.add_component("transform", TransformComponent())
pipeline.add_component("analyze", AnalyzerComponent())
pipeline.add_component("evaluate", EvaluatorComponent())
pipeline.add_component("format", FormatterComponent())
pipeline.add_component("persist", PersistenceGateway())

# Wire connections
pipeline.connect("data.raw_data", "transform.input")
pipeline.connect("transform.output", "analyze.input")
pipeline.connect("analyze.output", "evaluate.input")
pipeline.connect("evaluate.output", "format.input")
pipeline.connect("format.output", "persist.input")

# Run
result = await pipeline.run_async({"data": {"input_id": "123"}})
```

## Integration Notes

### Data Flow

```mermaid
flowchart TB
    subgraph External["External Systems"]
        API1[(Source API)]
        DB1[(Data Store)]
    end

    subgraph Platform["Platform Services"]
        SVC1[service-ai-workflow]
        SVC2[service-ai-gateway]
    end

    subgraph ThisPipeline["This Pipeline"]
        P[Pipeline Components]
    end

    API1 -.->|"DataGateway reads"| P
    SVC1 -->|"Triggers pipeline"| P
    P -->|"Results"| SVC2
    P -.->|"PersistenceGateway writes"| DB1
```

### Suggested Integration Points

1. **Trigger**: Called from `service-ai-workflow` when [event/condition]
2. **Input source**: Data comes from [describe source]
3. **Output destination**: Results go to [describe destination]
4. **Error handling**: Failures should [describe expected behavior]

### Known Limitations

- Limitation 1: Description and workaround if any
- Limitation 2: Description and workaround if any

### Future Improvements

- [ ] Planned improvement 1
- [ ] Planned improvement 2

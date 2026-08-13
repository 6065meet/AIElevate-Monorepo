# [Component Name]

> **Type**: LLM Agent | Gateway | Processor | Formatter
>
> **Status**: Draft | In Review | Ready for Integration

## Component Context

```mermaid
flowchart LR
    subgraph stage1["Stage 1: Data Retrieval"]
        A[DataGateway]
    end

    subgraph stage2["Stage 2: Processing"]
        B[TransformComponent]
        C[["ThisComponent"]]
    end

    subgraph stage3["Stage 3: Output"]
        D[FormatterComponent]
        E[PersistenceGateway]
    end

    A -->|"raw_data: RawModel"| B
    B -->|"transformed: TransformedModel"| C
    C -->|"result: OutputModel"| D
    D -->|"formatted: FormattedModel"| E

    style C fill:#e1f5fe,stroke:#01579b,stroke-width:2px
```

### Data Flow / Processing Logic

```mermaid
flowchart TD
    subgraph Inputs["Inputs"]
        I1["input_name: str"]
        I2["optional_param: dict | None"]
    end

    subgraph ThisComponent["ThisComponent Processing"]
        direction TB
        P1[1. Validate inputs]
        P2[2. Prepare request / render template]
        P3[3. Call external service or LLM]
        P4[4. Parse and validate response]
        P5[5. Build output model]

        P1 --> P2 --> P3 --> P4 --> P5
    end

    subgraph Outputs["Outputs"]
        O1["output_name: OutputModel"]
    end

    I1 --> P1
    I2 --> P1
    P5 --> O1
```

### Integration Points

| Direction | Component | Connection | Data Type |
|-----------|-----------|------------|-----------|
| **Receives from** | `UpstreamComponent` | `.output_field` → `.input_name` | `UpstreamModel` |
| **Sends to** | `DownstreamComponent` | `.output_name` → `.input_field` | `OutputModel` |
| **Alternative** | `OtherConsumer` | `.output_name` → `.data` | `OutputModel` |

## Interface

This section is **critical** for Platform integration. Define exactly what goes in and what comes out.

### Inputs

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `input_name` | `str` | Yes | Description of this input |
| `optional_param` | `dict[str, Any] \| None` | No | Description with default behavior |

### Outputs

| Output Key | Type | Description |
|------------|------|-------------|
| `output_name` | `ModelName` | Description of this output |


### Pipeline Wiring Example

```python
from haystack import Pipeline

pipeline = Pipeline()

# Add components
pipeline.add_component("upstream", UpstreamComponent())
pipeline.add_component("this_component", ThisComponent())
pipeline.add_component("downstream", DownstreamComponent())

# Wire connections
pipeline.connect("upstream.output_field", "this_component.input_name")
pipeline.connect("this_component.output_name", "downstream.input_field")
```

## Edge Cases

| Scenario | Behavior | Output |
|----------|----------|--------|
| Empty input | Returns low-confidence result | `confidence: 0.2, reasoning: "No input provided"` |
| API timeout | Retries 3 times with backoff | `RuntimeError` if all fail |
| Invalid response | Sends repair instruction to LLM | Valid output or error after retries |
| Partial data | Processes available fields | `confidence` adjusted based on completeness |

### Error Handling

- **API errors**: Exponential backoff retry (1s, 2s, 4s), then raise
- **Validation errors**: Log warning, retry with repair prompt
- **Missing data**: Return result with reduced confidence and explanatory reasoning

## Dependencies

### External Services

| Service | Purpose | Required | Failure Mode |
|---------|---------|----------|--------------|
| PolicyBot API | Query medical policies | Yes | Returns `uncertain` with low confidence |
| LLM (Qwen3) | Generate structured responses | Yes | Raises `RuntimeError` after retries |

### Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `API_KEY` | Authentication for service X | Yes | — |
| `TIMEOUT_SECONDS` | Request timeout | No | `30` |

## Usage Examples

### Basic Usage

```python
from resource_ds.pipelines.pipeline_name.components import ComponentName

component = ComponentName()
result = component.run(input_name="value")
print(result["output_name"])
```

### In a Haystack Pipeline

```python
from haystack import Pipeline
from resource_ds.pipelines.pipeline_name.components import (
    ComponentName,
    UpstreamComponent,
    DownstreamComponent,
)

pipeline = Pipeline()
pipeline.add_component("upstream", UpstreamComponent())
pipeline.add_component("this", ComponentName())
pipeline.add_component("downstream", DownstreamComponent())

pipeline.connect("upstream.output", "this.input_name")
pipeline.connect("this.output_name", "downstream.input")

result = await pipeline.run_async(initial_input="value")
```

### With Custom Configuration

```python
component = ComponentName(
    custom_option=True,
    timeout=60,
)
```

## Open Questions

List any unresolved questions for Platform team review:

- [ ] Question 1?
- [ ] Question 2?

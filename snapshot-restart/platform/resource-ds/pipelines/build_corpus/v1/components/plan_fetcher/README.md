# PlanFetcher Component

The `PlanFetcher` component is responsible for retrieving raw insurance plan data from the PolicyBot source. It serves as the data ingestion point for the `BuildCorpusPipeline`.

## Features

- **Source Integration**: Interfaces with `PolicyBotInput` to fetch canonical plan data.
- **Type Conversion**: Maps raw dictionary-based plan data into structured `RawPlan` Pydantic models.
- **Configurable Limits**: Supports a `limit` parameter to control the volume of data fetched during a single run.

## Input

This component does not require any input when run as the first node in a pipeline.

## Output

| Name | Type | Description |
|------|------|-------------|
| `plans` | `List[RawPlan]` | A list of structured raw plan objects including name, ID, and payer info. |

## Usage

```python
from build_corpus.v1.components.plan_fetcher.component import PlanFetcher

fetcher = PlanFetcher(limit=1000)
result = fetcher.run()

print(f"Fetched {len(result['plans'])} plans.")
```

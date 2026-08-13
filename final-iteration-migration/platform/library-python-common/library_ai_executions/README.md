# Execution Tracking Library

This library provides the execution recording layer for persisting Haystack pipeline execution data to Elasticsearch.

## Features

- Record Haystack pipeline execution steps to Elasticsearch
- Persist data to Elasticsearch indices (`executions` and `execution_steps`)
- Support for connection context and organization tracking

## Architecture

This library contains **only the data persistence layer**:
- `ExecutionRecorder`: Handles all Elasticsearch operations for execution tracking
- `ExecutionStatus`: Common status enum
- `core/config.py`: Configuration constants (index names)

**Note:** Haystack tracer integration and setup functions are in the service that uses this library (e.g., service-ai-workflow).

## Installation

```bash
poetry add library-ai-executions
```

## Usage

```python
from library_ai_executions import ExecutionRecorder, ExecutionStatus

recorder = ExecutionRecorder()
execution_id = await recorder.start_execution(
    organization_id="org-123",
    pipeline_name="my-pipeline"
)

# Record step execution...
await recorder.record_step_started(
    execution_id=execution_id,
    organization_id="org-123",
    pipeline_name="my-pipeline",
    step_uuid="step-uuid",
    step_name="my-step"
)

# End execution...
await recorder.end_execution(
    execution_id=execution_id,
    status=ExecutionStatus.SUCCESS
)
```

See the service that uses this library for complete tracing integration examples.


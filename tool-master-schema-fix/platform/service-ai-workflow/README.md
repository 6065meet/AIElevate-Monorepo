# Agent Service

FastAPI Service for Intelligent Workflow Execution and Agent Management

## Introduction

The Agent Service is a REST API built with FastAPI designed to manage and execute intelligent workflows, agents, and computational pipelines. It serves as a central hub for orchestrating complex business logic including RAG (Retrieval-Augmented Generation) pipelines, write-off ratio computations, and chargemaster data processing.

## Key Features

- **Agent Management**: Registry and execution of custom agents.
- **Workflow Execution**: Execute RAG-style and computation pipelines with configurable parameters
- **Write-off Ratio Computation**: Calculate write-off ratios for claims using Elasticsearch data
- **Metrics & Monitoring**: Prometheus metrics for request tracking and performance monitoring
- **Health Checks**: Built-in health check endpoint for service readiness
- **Structured Logging**: Comprehensive JSON-based logging with tracing support
- **CORS Support**: Cross-origin resource sharing for browser-based clients


## Global Architecture

```
+-------------------+         +------------------+
| Data Service      |         | Agent Service    |
| (FastAPI)         |<----->| (FastAPI)          |
+-------------------+         +------------------+
|                                      ^
v                                      v
+-------------------+         +------------------+
| Elasticsearch     |         | MCP Server       |
| Cluster           |         | (FastMCP)        |
+-------------------+         +------------------+
```

The Agent Service integrates with:
- **Elasticsearch**: For data retrieval and indexing in computation pipelines
- **Data Service**: For external data access and claim information
- **MCP Server**: For tool management and protocol integration

---

## Getting Started

### Installation

1. **Prerequisites**:
   - Python 3.11+
   - Poetry (dependency management)

2. **Clone the repository**:
   ```bash
   git clone https://github.com/Ailevate-LLC/platform.git
   cd service-ai-workflow
   ```

3. **Configure Environment Variables**:
   Environment configuration is handled in `app/core/config.py`. Key variables include:
   ```python
   DATA_SERVICE_URL: str | None = "http://localhost:9000"
   MCP_SERVER_URL: str | None = "http://localhost:7000/mcp"
   LLM_SERVICE_URL: str | None = "http://localhost:8000"
   CLAIM_SERVICE_URL: str | None = "http://localhost:8080"
   MAX_CONCURRENT_CLAIMS: int = 1
   MAX_CONCURRENT_PIPELINES: int = 1
   ```

4. **Install dependencies**:
   ```bash
   poetry install
   ```

5. **Run the server**:
   ```bash
   poetry run uvicorn app.main:app --reload
   ```

6. **Accessing the API Documentation**:
   - **Swagger UI**: http://localhost:8000/docs
   - **ReDoc**: http://localhost:8000/redoc

### Build and Test

```bash
poetry run python -m pytest tests
```

Format and lint code:
```bash
poetry run black app tests
poetry run ruff check app tests
```

## Project Structure

```
├── Dockerfile                    # Container image definition
├── README.md                     # This file
├── app
│   ├── main.py                  # FastAPI application entry point
│   ├── api
│   │   └── v1
│   │       └── endpoints
│   │           ├── agents.py    # Agent execution endpoints
│   │           ├── pipelines.py # Workflow execution endpoints
│   │           └── metrics.py   # Prometheus metrics endpoint
│   ├── agents
│   │   ├── base.py             # Base agent class
│   │   └── registry.py         # Agent factory and registry
│   ├── components
│   ├── core
│   │   └── config.py           # Application settings
│   ├── models
│   │   └── pipelines.py        # Data models (Request/Response)
│   ├── pipelines
│   │   ├── chargemaster.py     # Chargemaster processing pipeline
│   │   ├── registry.py         # Pipeline factory and registry
│   ├── retrieval
│   │   └── document_store.py   # Elasticsearch document store management
│   ├── llm
│   │   └── client.py           # LLM client integration
│   ├── tools
│   │   └── ...                 # Tool definitions for agents
│   └── utils
│       └── ...                 # Utility functions
├── tests
│   ├── conftest.py             # Pytest configuration and fixtures
│   ├── test_agents/            # Agent tests
│   ├── test_api/               # API endpoint tests
│   ├── test_components.py      # Component node tests
│   ├── test_pipelines/         # Pipeline tests
│   └── ...                     # Additional test modules
├── poetry.lock                 # Dependency lock file
├── pyproject.toml              # Project configuration and dependencies
├── service-ai-workflow.ci.yaml    # CI/CD pipeline configuration
└── service-ai-workflow.yaml       # Deployment configuration
```

## Architecture Overview

The application follows a layered architecture:

- **Endpoints**: Define external API interactions and request/response contracts
- **Models**: Define Pydantic models for data validation and serialization
- **Pipelines**: Orchestrate workflow execution and coordinate components
- **Components**: Implement specific computational tasks (e.g., write-off calculation)
- **Retrieval**: Manage data access via Elasticsearch and external services
- **Utils**: Provide shared utility functions and configurations

## Key Components

### Agents
Agents are executable entities that can be registered and invoked via the API. The agent registry provides factory and caching patterns for agent instantiation.

### Pipelines
Pipelines are composed of multiple nodes (components) that work together to process data. Two main pipeline types are implemented:

- **RAG Pipelines**: Retrieval-Augmented Generation for knowledge-based queries
- **Computation Pipelines**: Process claims data to compute metrics (e.g., write-off ratios)

### Write-off Ratio Pipeline
Computes write-off ratios for claims by:
1. Retrieving claims from Elasticsearch that lack a `write_off_ratio` field
2. Calculating ratios based on billed amounts, allowed amounts, paid amounts, and adjustments
3. Returning computed ratios in a structured format

## Configuration

Core configuration is managed through environment variables via `app/core/config.py` (Pydantic `BaseSettings`). Values can be overridden by a `.env` file locally or by the Kubernetes deployment manifest (`service-ai-workflow.yaml`) in production.

### Concurrency & Throughput

The service uses **pure asyncio** (single uvicorn worker, `replicas: 1`) with a two-level semaphore model. All concurrency is intra-process — no threads, multiprocessing, or task queues.

```
MAX_CONCURRENT_PIPELINES          ← outermost gate (registry.py)
  └─ MAX_CONCURRENT_CLAIMS        ← per-pipeline gate (phase2.py)
       └─ SERVICE_LINE_AGENT_MAX_CONCURRENCY  ← per-claim gate
```

**Chunk-size derivation** (phase2.py): `chunk_size = max(MAX_CONCURRENT_CLAIMS × 5, 10)` — keeps all semaphore slots busy with queued work during `asyncio.gather`.

**Total simultaneous LLM calls** at steady state: `MAX_CONCURRENT_CLAIMS × SERVICE_LINE_AGENT_MAX_CONCURRENCY`

| Variable | Default | K8s Value | Unit | Description |
|---|---|---|---|---|
| `MAX_CONCURRENT_PIPELINES` | `1` | `1` | pipelines | How many full pipeline runs execute simultaneously. Excess requests queue in the event loop. This is the outermost throughput gate. |
| `MAX_CONCURRENT_CLAIMS` | `1` | `1` | claims | How many individual claims are processed concurrently within a pipeline run (phase 2 semaphore). **Primary benchmark lever** — raising this is the fastest way to increase claim throughput. |
| `SERVICE_LINE_AGENT_MAX_CONCURRENCY` | `2` | `2` | service lines | How many denied service lines are processed concurrently *within a single claim*. Each slot makes an independent LLM call. |

#### Denied-claims exception

`denied_claims_remediation` no longer uses workflow service as an admission
queue.

- direct execution of `POST /api/v1/workflows/compute/denied_claims_remediation`
  is rejected unless it includes a valid executor handoff token
- `service-ai-executor` owns denied-claims queueing, concurrency admission, and
  the `queued`/`dispatched` runtime states
- workflow only claims the `running` state after validating that handoff token
- live denied-claims liveness is coordinated through Redis, not through the
  process-local pipeline semaphore

The global semaphore still exists for the rest of the service, but it is no
longer the denied-claims admission mechanism.

### Execution API ownership

Workflow still owns the execution control POST endpoints:

- `POST /api/v1/executions/resume`
- `POST /api/v1/executions/{execution_id}/restart`

Execution inspection and interruption endpoints have moved to `service-ai-executor`:

- `GET /api/v1/executions`
- `GET /api/v1/executions/steps/{claim_id}`
- `GET /api/v1/executions/{execution_id}`
- `GET /api/v1/executions/{execution_id}/steps`
- `GET /api/v1/executions/{execution_id}/steps/{step_id}`
- `POST /api/v1/executions/interrupt`

### LLM Retry & Timeout

Worst-case time per service-line call: `LLM_TIMEOUT × (1 + LLM_MAX_RETRIES)` = **900 s** at defaults.

Backoff between retries: `min(LLM_RETRY_WAIT_START × LLM_RETRY_WAIT_MULTIPLIER^n, LLM_RETRY_MAX_WAIT)` → 10 s, 20 s, 60 s (capped).

| Variable | Default | Unit | Description |
|---|---|---|---|
| `LLM_TIMEOUT` | `300` | seconds | Per-request timeout; doubles context for each retry attempt. |
| `LLM_MAX_RETRIES` | `2` | count | Retry attempts after the initial request fails (does not count the initial attempt). |
| `LLM_RETRY_WAIT_START` | `10` | seconds | Initial wait before first retry. |
| `LLM_RETRY_WAIT_MULTIPLIER` | `2` | multiplier | Each retry wait is multiplied by this (exponential backoff). |
| `LLM_RETRY_MAX_WAIT` | `60` | seconds | Cap on retry wait time regardless of backoff calculation. |

### Execution Observability (Redis → Elasticsearch)

Haystack node completions are buffered in Redis and flushed to Elasticsearch in batches to avoid overwhelming ES on long pipelines.

| Variable | Default | Unit | Description |
|---|---|---|---|
| `EXECUTION_STEP_BATCH_SIZE` | `25` | steps | Flush the step buffer to ES every N completed nodes. |
| `EXECUTION_STEP_FLUSH_INTERVAL_SECONDS` | `30` | seconds | Also flush if this many seconds have elapsed since the last flush. |
| `EXECUTION_STEP_BUFFER_TTL_SECONDS` | `21600` | seconds | Redis TTL for the per-execution step-buffer list (6 hrs). |
| `EXECUTION_RUNNING_TTL_SECONDS` | `21600` | seconds | Redis TTL for older workflow-side running sentinels. This is no longer the primary admission mechanism for denied-claims remediation, which now uses executor handoff plus the shared runtime coordinator. |
| `EXECUTION_UPDATE_MIN_INTERVAL_SECONDS` | `10` | seconds | Minimum time between execution-document writes to ES (debounce). |
| `EXECUTION_UPDATE_MIN_NODE_DELTA` | `10` | nodes | Also write the execution doc if at least this many new nodes have completed since the last write. |

### Denied-Claims Runtime Coordination

For denied-claims remediation, workflow participates in a shared
pipeline-scoped runtime model with executor:

1. executor claims `queued`
2. executor transitions to `dispatched` and calls workflow with an
   `executor_handoff_token`
3. workflow atomically claims `running`
4. workflow heartbeats that runtime record while the background task is active
5. workflow releases the runtime record on completion or failure

The shared runtime key shape is:

- `execution-runtime:denied-claims:v1:org:{org_id}`

This keeps one live source of truth for denied-claims ownership while leaving
Elasticsearch execution documents responsible for history and audit trails.

### Interrupt Controller (Redis-backed)

| Variable | Default | Unit | Description |
|---|---|---|---|
| `INTERRUPT_LEASE_TTL` | `60` | seconds | Redis ownership-lease duration. If the process crashes, the lease auto-expires and allows a new run. |
| `INTERRUPT_HEARTBEAT_INTERVAL` | `15` | seconds | How often the background heartbeat renews the lease. Must be significantly less than `INTERRUPT_LEASE_TTL`. |
| `INTERRUPT_SIGNAL_TTL` | `300` | seconds | TTL for interrupt signal keys in Redis. Prevents an orphaned "stop" signal from affecting a future execution. |

## Running Tests

Run all tests:
```bash
poetry run python -m pytest tests -v
```

Run specific test file:
```bash
poetry run python -m pytest tests/test_components.py -v
```

Run with coverage:
```bash
poetry run python -m pytest tests --cov=app --cov-report=html
```

## Deployment

The service is containerized and deployed using Docker. Build and run the container:

```bash
docker build -t service-ai-workflow .
docker run -p 8000:8000 service-ai-workflow
```

The service uses standard FastAPI ASGI deployment patterns and can be deployed to any ASGI-compatible platform (Kubernetes, Cloud Run, App Service, etc.).

## Monitoring

The service exposes Prometheus metrics at `/metrics` endpoint:
- `http_requests_total`: Total number of requests by method, endpoint, and status code
- `http_request_duration_seconds`: Request processing time histogram

Structured logging is automatically configured and outputs JSON-formatted logs for integration with log aggregation services.

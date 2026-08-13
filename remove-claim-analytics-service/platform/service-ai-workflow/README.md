# Agent Service

FastAPI Service for Intelligent Workflow Execution and Agent Management

## Introduction

The Agent Service is a REST API built with FastAPI designed to manage and execute intelligent workflows, agents, and computational pipelines. It serves as a central hub for orchestrating complex business logic including RAG (Retrieval-Augmented Generation) pipelines, write-off ratio computations, and chargemaster data processing.

## Key Features

- **Agent Management**: Registry and execution of custom agents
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
   DATA_SERVICE_URL: Optional[str] = "http://localhost:9000"
   MCP_SERVER_URL: Optional[str] = "http://localhost:7000"
   ELASTICSEARCH_URL: Optional[str] = "http://localhost:9200"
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
│   │   └── writeoff_ratio.py   # Write-off computation nodes
│   ├── core
│   │   └── config.py           # Application settings
│   ├── models
│   │   └── pipelines.py        # Data models (Request/Response)
│   ├── pipelines
│   │   ├── chargemaster.py     # Chargemaster processing pipeline
│   │   ├── registry.py         # Pipeline factory and registry
│   │   └── writeoff_ratio.py   # Write-off ratio computation pipeline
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

Core configuration is managed through environment variables. See `app/core/config.py` for all available settings:

```python
DATA_SERVICE_URL         # URL for the Data Service
MCP_SERVER_URL          # URL for the MCP Server
ELASTICSEARCH_URL       # Elasticsearch cluster URL
```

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

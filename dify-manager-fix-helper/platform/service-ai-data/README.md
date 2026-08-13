# Data Service 

FastAPI Service For Abstracting Interactions with ElasticSearch.

## Introduction
The Data Service is a FastAPI-based orchestration layer that provides secure, scalable CRUD operations for Elasticsearch. It acts as a centralized interface between external services and our Elasticsearch cluster, ensuring consistent data handling and abstracting complex Elasticsearch queries.

## Key Features

- **Document Management**: Full CRUD operations for Elasticsearch documents
- **Index Orchestration**: Create/update indices with configurable mappings
- **Search API**: Unified interface for complex Elasticsearch queries
- **Validation Layer**: Schema enforcement for document operations
- **Bulk Operations**: Efficient bulk indexing and document updates

## Bootstrap Process

The service includes an automatic bootstrap process that runs during startup:

- **Index Management**: Automatically creates and configures required Elasticsearch indices
- **Mapping Setup**: Ensures proper field mappings and index settings are applied
- **Health Check Availability**: The `/health` endpoint responds immediately during bootstrap for Kubernetes liveness/readiness probes
- **API Protection**: Non-essential API endpoints are blocked with 503 responses until bootstrap completes

**Bootstrap Behavior**:
- Bootstrap runs in the background without blocking the FastAPI application startup
- File locking prevents multiple concurrent bootstrap processes
- A marker file tracks bootstrap completion to avoid redundant runs
- The process is cross-platform compatible (Windows/Linux)


## Global Architecture

```bash

+-------------------+ +------------------+
| Data Service      | | External Service |
| (FastAPI) |<------->| (REST Clients)   |
+-------------------+ +------------------+
|
v
+-------------------+
| Elasticsearch |
| Cluster |
+-------------------+

```

---

## Getting Started

### Prerequisites

- Python 3.9+
- Poetry 1.2+

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Ailevate-LLC/platform.git
   cd service-ai-data
   ```

2. **Install dependencies**:
    ```bash
    poetry install
    ```

3. **Generate Elasticsearch mappings** (REQUIRED for development):
    ```bash
    poetry run generate-mappings
    ```

4. **Configure Environment Variables**:
    ```.env
    ELASTICSEARCH_HOST=your-es-host:9200
    ELASTICSEARCH_USER=your-username
    ELASTICSEARCH_PASSWORD=your-password
    ELASTICSEARCH_CA_PATH=/path/to/ca/certificate
    ```

5. **Run the server**:
    ```bash
    poetry run uvicorn app.main:app --reload
    ```

6. **Accessing the API Documentation**:
   **Swagger UI: http://localhost:8000/docs**

## Development Setup

### Available Development Scripts

- **`poetry run generate-mappings`** - Generate Elasticsearch mappings from JSON schemas

### Development Workflow

1. **First time setup:**
   ```bash
   poetry install
   poetry run generate-mappings  # Generates mappings
   ```

2. **When schemas change:**
   ```bash
   poetry run generate-mappings
   ```

3. **Before running tests:**
   ```bash
   poetry run generate-mappings  # Ensure mappings are up-to-date
   poetry run pytest
   ```

### Automatic Mapping Generation

Mappings are automatically generated during:
- Docker builds (via Dockerfile)
- CI/CD pipelines

For local development, run `poetry run generate-mappings` after any schema changes.

### Build and Test
    ```bash
    poetry run python -m pytest tests
    ```

## Project Structure

```
app
├── api
│   ├── dependencies.py
│   └── v1
│       └── endpoints
│           └── data.py
├── core
│   └── config.py
├── main.py
├── managers
│   ├── data_manager.py
│   ├── elastic_connection_manager.py
│   ├── reindex_manager.py
│   └── startup_manager.py
├── models
│   ├── document.py
│   ├── elastic_connection.py
│   ├── index.py
│   └── query.py
├── resources
│   ├── mappings/
│   └── seed_data/
└── services
    └── elastic_service.py
```


### Overview
The architecture of this application is broken up into Endpoints, Models, Managers, Services and Resources. Endpoints are responsible for defining external interactions, the models for standards of input and output, the managers for business logic, the services for interacting with external systems like Elasticsearch, and resources for configuration data like mappings and seed data.

Within core/config.py there are definitions of ENV vars used by the application. 

The dockerfile defines how this application is deployed, and the YAML files are for development pipelines.

Pytest.ini is a necessary helper for pytest.
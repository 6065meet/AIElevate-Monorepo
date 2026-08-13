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
- A Redis distributed lock prevents multiple concurrent bootstrap processes
- Bootstrap readiness/status are keyed by rollout epoch using `AILEVATE_CUSTOMER_BUILD_ID`
- Bootstrap runs once per rollout epoch across the cluster

**Rollout Epoch Semantics**:

- Redis startup keys include `AILEVATE_CUSTOMER_BUILD_ID`:
  - `startup:bootstrap:<build_id>:ready`
  - `startup:bootstrap:<build_id>:status`
  - `startup:elastic:<build_id>:ready`
  - `startup:elastic:<build_id>:status`
- If one pod dies and is replaced within the same rollout epoch, bootstrap does not rerun.
- On a new deploy (new `AILEVATE_CUSTOMER_BUILD_ID`), keys move to a new epoch and bootstrap runs once again for that rollout.
- If `AILEVATE_CUSTOMER_BUILD_ID` is empty, the service falls back to `unknown-build`.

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

The service is using Azure Key Vault for secrets management. For local development, you can override these by setting the following environment variables in a `.env` file at the project root:

```bash
#.env

# Get AKV_VAULT_NAME from the AKV service
# kubectl exec -n ai svc/service-ai-data -- printenv AKV_VAULT_NAME
AKV_VAULT_NAME=''

# Override AKV values if needed for local development
AKV_ES_URL=http://localhost:9200
AKV_ES_USER=elastic
AKV_ES_PASSWORD=elastic_password
AKV_ES_ADMIN_EMAIL=''
```

5. **Run the server**:

```bash
poetry run uvicorn app.main:app --reload
```

6. **Accessing the API Documentation**:

**Swagger UI: <http://localhost:8000/docs>**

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

### Connect to a Cluster

**Port-forward Elasticsearch:**

```bash
kubectl port-forward -n elastic svc/platform-es-http 9200:9200
```

**Get Azure Key Vault name:**

```bash
kubectl exec -n ai svc/service-ai-data -- printenv AKV_VAULT_NAME
```

**Configure local overrides** (`.env` file):

The service automatically uses your Azure CLI credentials to connect to Key Vault. If running locally with a port-forwarded or local Elasticsearch instance, override the connection settings:

```bash
AKV_VAULT_NAME=your-vault-name  # Retrieved from command above
AKV_ES_URL=http://localhost:9200
AKV_ES_USER=elastic
AKV_ES_PASSWORD=elastic_password
AKV_ES_ADMIN_EMAIL=admin@example.com
```

These `AKV_*` environment variables take precedence over values stored in Azure Key Vault, allowing you to work locally without modifying production secrets.


### Automatic Mapping Generation

Mappings are automatically generated during:

- Docker builds (via Dockerfile)
- CI/CD pipelines

For local development, run `poetry run generate-mappings` after any schema changes.

#### Mapping Organization

Elasticsearch mappings are organized into two folders:

- **`app/resources/mappings/static/`**: Manually maintained mappings for indices that don't have corresponding JSON schemas or require custom configuration.
- **`app/resources/mappings/dynamic/`**: Auto-generated from JSON schemas in `library-schemas-common`. These mappings are created by the `generate-mappings` script and should not be manually edited. To add new dynamic mappings, add an entry to `scripts/generate_mappings.py`.

All mapping files are processed to create/update Elasticsearch indices.

### Build and Test

```bash
poetry run python -m pytest tests
```

## Project Structure

```bash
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
│   │   ├── dynamic/      # Auto-generated from JSON schemas
│   │   └── static/       # Manually maintained mappings
│   └── seed_data/
└── services
    └── elastic_service.py
```

### Overview

The architecture of this application is broken up into Endpoints, Models, Managers, Services and Resources. Endpoints are responsible for defining external interactions, the models for standards of input and output, the managers for business logic, the services for interacting with external systems like Elasticsearch, and resources for configuration data like mappings and seed data.

Within core/config.py there are definitions of ENV vars used by the application.

The dockerfile defines how this application is deployed, and the YAML files are for development pipelines.

Pytest.ini is a necessary helper for pytest.


# Startup Procedure Flow Diagram

```mermaid
flowchart TD
    A[Service start] --> B[init_redis_runtime]
    B --> C[set elastic/bootstrap status defaults]
    C --> D[Spawn coordinator task]

    D --> E{Load ES config from AKV cached secrets}
    E -->|None/missing| F[Log: no ES config]
    F --> G[Service stays gated]
    G --> H[Only allow /health /metrics /docs /api/v1/product-setup /api/v1/akv]
    G --> I[All other endpoints return 503 setup]

    E -->|Found| J[ecm.apply_connection]
    J -->|fail| G
    J -->|success| K[_bootstrap_once_if_needed]

    K --> L{bootstrap ready exists for current build_id epoch?}
    L -->|yes| M[Skip bootstrap for this rollout]
    L -->|no| O[bootstrap.trigger background task]

    O --> P[BootstrapController background _run]
    P --> Q[Acquire Redis lock bootstrap_run + heartbeat]
    Q -->|lock busy| R[Skip local run; other pod may be running]
    Q -->|acquired| S[StartupManager.run]
    S --> T[set_status_in_progress]
    T --> U[setup indices + seed + defaults]
    U -->|success| V[set_status_complete + mark_bootstrap_ready]
    U -->|error| W[set_status_error]

    D --> X[coordinator awaits bootstrap.wait_complete]
    X --> Y{bootstrap ready?}
    Y -->|yes| Z[start background task runner]
    Y -->|no| G

    AA[/api/v1/product-setup/config/apply/] --> AB[Acquire distributed lock config_apply]
    AB -->|busy| AC[409 another config update in progress]
    AB --> AD{bootstrap actively running?}
    AD -->|yes| AE[409 cannot change config while bootstrap running]
    AD -->|no| AF[ecm.apply_connection]
    AF -->|fail| AG[400 invalid ES config]
    AF --> AH[save_record_to_akv_async + invalidate redis AKV cache]
    AH -->|fail| AI[500 persist failure]
    AH --> AK[bootstrap.trigger]
    AK -->|false| AE
    AK -->|true| AL[200 ok bootstrap_triggered true]

    AM[/api/v1/akv GET/POST/DELETE/] --> AN[AKVManager async methods]
    AN --> AO[AKVService async Azure client]
    AO --> AP[Set/Delete invalidate ECM redis secret cache key]

```

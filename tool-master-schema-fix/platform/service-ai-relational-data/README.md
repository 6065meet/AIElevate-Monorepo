# Relational Data Service (`service-ai-relational-data`)

PostgreSQL-backed data management service for the Ailevate Platform. This service acts as the primary relational persistence layer for the AI platform, managing both domain entities (Claims, Encounters, Services) and platform OLTP data (Organizations, Connections, Users).

## 🚀 Overview

The Relational Data Service is a FastAPI-based microservice that provides:

- **Explicit Database Modeling**: SQLAlchemy models defined explicitly for the Claims Domain (Zone 1) and Platform OLTP (Zone 2).
- **Automated Database Management**: Alembic migrations from `library-schemas-common/db/postgres/migrations/versions` auto-apply on startup (gated by feature flags for safety).
- **Materialized Views & Projections**: Maintains high-performance read models like `mv_claim_encounters` and `mv_claim_services`.
- **Decoupled SQL Resources**: Core DB assets (views, seeds) are maintained centrally in `library-schemas-common/db/postgres`.
- **Role-Based Access**: Teams, roles, and user management.
- **Tenant Management**: Multi-tenant architecture with robust connection handling.
- **Observability**: OpenTelemetry tracing and Prometheus metrics.
- **Authentication**: API key-based security.
- **Distributed Coordination**: Uses Redis to lock database bootstrapping across multiple instances and share startup state.

---

## Prerequisites

- **Python 3.11+**
- **Poetry 1.7+**
- **PostgreSQL 16+** (or use Docker Compose)
- **Docker & Docker Compose** (optional, for local development)

---

## Installation

### 1. Clone the Repository

```bash
git clone https://github.com/Ailevate-LLC/platform.git
cd platform/service-ai-relational-data
```

### 2. Install Dependencies

```bash
poetry install
```

### 3. Verify Database Assets

The explicit SQLAlchemy models are located in `app/models/domain/`.
SQL migrations, views, and seed data reside in `../library-schemas-common/db/postgres/`. Ensure both folders are cloned and aligned because the service reads these SQL files at bootstrap time.

### 4. Configure Environment Variables

Copy the example environment file and configure:

```bash
cp .env.example .env
```

Edit `.env` with your PostgreSQL connection details and configuration.

---

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `ENVIRONMENT` | Environment name | `development` |
| `POSTGRES_DATABASE` | PostgreSQL database name | `postgres` |
| `PROMETHEUS_ENABLED` | Enable Prometheus metrics | `true` |
| `LAUNCHDARKLY_SDK_KEY` | LaunchDarkly SDK key for feature flags | — |
| `AILEVATE_CUSTOMER_ENVIRONMENT` | Customer environment (e.g. `local`) | `local` |
| `REDIS_URL` | Redis connection URL | `redis://localhost:6379/0` |
| `REDIS_KEY_PREFIX` | Redis key namespace prefix | `service-ai-relational-data` |
| `AKV_MODE` | AKV mode (`remote`, `local`, `stub`) | `remote` |
| `AKV_VAULT_NAME` | Azure Key Vault name | — |
| `LOCAL_AKV_BASE_URL` | Local AKV base URL (when `AKV_MODE=local`) | `http://localhost:3700` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | OpenTelemetry collector endpoint | `http://localhost:4317` |

PostgreSQL connection credentials are sourced from Azure Key Vault:

| AKV Secret | Description |
|------------|-------------|
| `postgres-host` | PostgreSQL host |
| `postgres-port` | PostgreSQL port |
| `postgres-user` | PostgreSQL username |
| `postgres-password` | PostgreSQL password |

---

## Running Locally

### Option 1: Docker Compose (Recommended)

Start PostgreSQL and the service. To automatically apply database migrations on startup, pass the required environment variables:

```bash
ENVIRONMENT=local RELEASE_AI_9530_RELATIONAL_DB=true docker compose up --build
```

The service will be available at `http://localhost:8000`

### Option 2: Manual Setup

1. **Start PostgreSQL** using Docker:
```bash
docker compose up -d postgres
```

2. **Run the service:**

```bash
ENVIRONMENT=local RELEASE_AI_9530_RELATIONAL_DB=true poetry run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

3. **Access the API:**
   - API Documentation: `http://localhost:8000/docs`
   - Health Check: `http://localhost:8000/health`
   - Detailed Status: `http://localhost:8000/api/v1/status`

---

## Database Migrations

### Automatic Migrations

Migrations auto-apply on service startup when the relational DB feature flag (`release-ai-9530-relational-db`) is enabled.

The bootstrap process:

1. Verifies PostgreSQL connection.
2. Checks feature flag (`release-ai-9530-relational-db`).
3. Acquires a Redis lock to prevent concurrent migration runners.
4. Runs `alembic upgrade head` via subprocess.
5. Marks the service as ready.

### Schema Change Workflow

PostgreSQL schema changes are authored as plain SQL in `library-schemas-common`, not generated from SQLAlchemy models.

1. Add a new migration file under `../library-schemas-common/db/postgres/migrations/` using the next version number, for example `V023__new_entity.sql`.
2. Keep each migration focused on one entity, projection, or relationship change.
3. Write PostgreSQL DDL directly in the migration file (`CREATE TABLE`, `ALTER TABLE`, constraints, indexes, partitions, views, and related reference-data inserts).
4. Review and test the SQL against a local PostgreSQL database.
5. Update SQLAlchemy models in `app/models/domain/` only when the service needs ORM/query access to the new schema.
6. Restart the service or run the SQL directly with your preferred PostgreSQL tooling.

### Migration Files

- **Location**: `../library-schemas-common/db/postgres/migrations/`
- **Current scope**: entity-level migrations through Zone 2 only; Zone 3 audit migrations will be added later.
- **Current files**: `V001__carc.sql` through `V022__claim_organization_fk.sql`
- **Tracking table**: `schema_migrations`

### Database Schema Diagram

Generate a Mermaid ER diagram from the SQLAlchemy models after model changes:

```bash
poetry run generate-er-diagram
```

This command:
- Introspects SQLAlchemy model objects in `app/models/models.py`
- Extracts foreign key relationships from model metadata
- Generates a Mermaid entity-relationship diagram
- Outputs to `docs/er-diagram.mmd`

The diagram is a service query-model aid only; it is not the source of schema DDL.

---

## API Documentation

### Accessing the API

**Swagger UI**: `http://localhost:8000/docs`
**OpenAPI JSON**: `http://localhost:8000/openapi.json`

### Authentication

All API endpoints (except `/health`, `/docs`, `/metrics`) require an API key:

```bash
curl -H "X-API-Key: dev-key-1" http://localhost:8000/api/v1/status
```

---

## Testing

### Run Tests

```bash
# Run all tests
poetry run pytest

# Run with coverage
poetry run pytest --cov=app --cov-report=html

# Run specific test file
poetry run pytest tests/test_api/test_users.py

# Run with verbose output
poetry run pytest -v
```

### Coverage Report

After running tests with coverage, open `htmlcov/index.html` in a browser to view the detailed coverage report.

### Test Structure

```
tests/
├── conftest.py           # Shared fixtures
├── test_api/             # API endpoint tests
├── test_services/        # Service layer tests
├── test_managers/        # Manager tests
└── test_migrations/      # Migration tests
```

---

## Docker Build & Deployment

### Building the Docker Image

Build the Docker image from the **repository root** (not from the service directory):

# Build the image
docker build -f service-ai-relational-data/Dockerfile -t relational-data-service:latest .
```

**Note:** The Dockerfile must be built from the repository root because it needs access to:
- `library-python-common/` - Shared Python libraries (logging, tracing, Redis, feature flags)
- `library-schemas-common/` - Shared PostgreSQL SQL resources
- `service-ai-relational-data/` - The service code itself

### Build with Version Tag

```bash
# Build with specific version tag
docker build -f service-ai-relational-data/Dockerfile -t relational-data-service:1.0.0 .

# Build with multiple tags
docker build -f service-ai-relational-data/Dockerfile \
  -t relational-data-service:latest \
  -t relational-data-service:1.0.0 \
  .
```

### Running the Docker Container

#### Run with Environment File

```bash
# Create .env file with configuration
docker run -d \
  --name relational-data \
  -p 8000:8000 \
  --env-file .env \
  relational-data-service:latest
```

---

## Development Workflow

### Database Development Workflow

This service uses explicit SQLAlchemy models for ORM/querying, while PostgreSQL DDL lives in `../library-schemas-common/db/postgres/migrations/`.

#### Workflow for Adding/Modifying Entities:

1. **Create a SQL migration** in `../library-schemas-common/db/postgres/migrations/`.
   ```bash
   vi ../library-schemas-common/db/postgres/migrations/V004__add_new_field.sql
   ```

2. **Update SQLAlchemy models** in `app/models/domain/` only for fields/tables the service queries.
   ```bash
   vi app/models/domain/platform.py
   ```

3. **Review and test the SQL** against PostgreSQL, then restart the service to let the bootstrap loader apply pending migrations.

4. **Implement service/endpoint logic** using the updated models.

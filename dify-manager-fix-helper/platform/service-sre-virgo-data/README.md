# Virgo Data Service

PostgreSQL-backed data management service for the Virgo application. This service manages users, teams, roles, customers, tenants, and product licensing through a comprehensive REST API.

## 🚀 Overview

The Virgo Data Service is a FastAPI-based microservice that provides:

- **Automated Database Management**: Alembic migrations auto-apply on startup
- **CRUD API**: RESTful endpoints for all Virgo entities
- **Role-Based Access**: Teams, roles, and user management
- **Tenant Management**: Multi-tenant architecture with licensing
- **Customer Management**: Enterprise and contact tracking
- **Observability**: OpenTelemetry tracing and Prometheus metrics
- **Authentication**: API key-based security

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
cd platform/service-sre-virgo-data
```

### 2. Install Dependencies

```bash
poetry install
```

### 3. Generate Models (If Needed)

**Note:** Models are typically already available from the `pydantic_generated_models` and `sqlalchemy_generated_models` library packages. You only need to regenerate if schemas have changed.

**To regenerate models:**

```bash
# Generate both Pydantic and SQLAlchemy models
poetry run generate-pydantic-models
poetry run generate-sqlalchemy-models
```

These commands:
- Read JSON schemas from `library-schemas-common/virgo/`
- Generate Pydantic v2 models for API request/response validation
- Generate SQLAlchemy models for database operations
- Create type-safe models for all entities
- Output models to the library packages (`pydantic_generated_models` and `sqlalchemy_generated_models`)

**When to regenerate:**
- After modifying any JSON schema in `library-schemas-common/virgo/`
- After pulling changes that update schemas
- First time setup (if models are missing)

### 4. Configure Environment Variables

Copy the example environment file and configure:

```bash
cp .env.example .env
```

Edit `.env` with your PostgreSQL connection details and API keys.

---

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `POSTGRES_HOST` | PostgreSQL host | `localhost` |
| `POSTGRES_PORT` | PostgreSQL port | `5432` |
| `POSTGRES_USER` | PostgreSQL username | `virgo_user` |
| `POSTGRES_PASSWORD` | PostgreSQL password | `virgo_password` |
| `POSTGRES_DATABASE` | PostgreSQL database name | `virgo_db` |
| `VIRGO_API_KEYS` | Comma-separated API keys | `dev-key-1,dev-key-2` |
| `LOG_LEVEL` | Logging level | `INFO` |
| `ENVIRONMENT` | Environment name | `development` |
| `DISABLE_AUTH` | Disable auth (dev only) | `false` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | OpenTelemetry endpoint | `http://localhost:4317` |
| `PROMETHEUS_ENABLED` | Enable Prometheus | `true` |

---

## Running Locally

### Option 1: Docker Compose (Recommended)

Start PostgreSQL and the service:

```bash
docker-compose up
```

The service will be available at `http://localhost:8000`

### Option 2: Manual Setup

1. **Start PostgreSQL** (ensure it's running and accessible)

2. **Run the service:**

```bash
poetry run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

3. **Access the API:**
   - API Documentation: `http://localhost:8000/docs`
   - Health Check: `http://localhost:8000/health`
   - Detailed Status: `http://localhost:8000/api/v1/status`

---

## Database Migrations

### Automatic Migrations

Migrations auto-apply on service startup. The bootstrap process:

1. Verifies PostgreSQL connection
2. Acquires file lock (prevents concurrent migrations)
3. Runs `alembic upgrade head`
4. Seeds default data (roles, regions, products)
5. Marks service as ready

### Schema Change Workflow

When modifying the database schema, follow this workflow:

#### 1. Update JSON Schemas

Edit the JSON schema files in `library-schemas-common/virgo/`:

```bash
# Example: editing tenant schema
vim library-schemas-common/virgo/tenant.json
```

**Key schema features:**
- `x-foreign-key`: Defines foreign key relationships
  ```json
  "enterprise_id": {
    "type": "string",
    "format": "uuid",
    "x-foreign-key": {
      "table": "enterprise",
      "column": "enterprise_id",
      "onDelete": "CASCADE"
    }
  }
  ```
- `x-primary-key`: Marks composite primary key columns
  ```json
  "team_id": {
    "type": "string",
    "format": "uuid",
    "x-primary-key": true
  }
  ```

#### 2. Regenerate SQLAlchemy Models

After modifying schemas, regenerate the SQLAlchemy models:

```bash
poetry run generate-sqlalchemy-models
```

This command:
- Reads all JSON schemas from `library-schemas-common/virgo/`
- Processes `x-foreign-key` and `x-primary-key` metadata
- Generates SQLAlchemy 2.0 models with:
  - Proper `ForeignKey` constraints with `ondelete` behavior
  - Composite primary keys
  - Type mappings (UUID, String, Integer, Date, DateTime, ENUM)
- Outputs to `sqlalchemy_generated_models` library package
- Updates service imports in `app/models/models.py`

#### 3. Generate Migration File

**Prerequisites:** Ensure PostgreSQL is running and accessible (required for autogenerate to compare current state).

Generate a migration file automatically:

```bash
poetry run generate-migration "description of changes"
```

Example:

```bash
poetry run generate-migration "add networking_rule and team relationships"
```

This command:
- Compares current SQLAlchemy models with database schema
- Detects changes automatically:
  - New/removed tables
  - New/removed columns
  - Modified column types
  - Foreign key changes
  - Index changes
- Creates a timestamped migration file in `migrations/versions/`
- Names the file with your description

**Note:** The autogenerate feature requires a database connection to compare against. Ensure your `.env` file has correct PostgreSQL credentials.

#### 4. Review Generated Migration

Always review the generated migration file before applying:

```bash
# The file will be created with a timestamp prefix
cat migrations/versions/YYYYMMDD_HHMMSS_description_of_changes.py
```

Check for:
- Correct table/column operations
- Proper foreign key constraints
- Index creation/removal
- Any operations that might lose data (downgrade particularly)

#### 5. Apply Migration

Apply the migration to your database:

```bash
poetry run alembic -c migrations/alembic.ini upgrade head
```

Or restart the service (migrations auto-apply on startup).

### Manual Migration Commands

```bash
# View migration history
poetry run alembic -c migrations/alembic.ini history

# Check current version
poetry run alembic -c migrations/alembic.ini current

# Apply all pending migrations
poetry run alembic -c migrations/alembic.ini upgrade head

# Rollback one migration
poetry run alembic -c migrations/alembic.ini downgrade -1

# Create an empty migration file (manual approach)
poetry run alembic -c migrations/alembic.ini revision -m "description"
```

### Migration Files

- **Location**: `migrations/versions/`
- **001_initial.py**: Creates all tables and indexes
- **002_seed_data.py**: Seeds default roles, regions, and products

### Database Schema Diagram

Generate a Mermaid ER diagram from the SQLAlchemy models:

```bash
poetry run generate-er-diagram
```

This command:
- Introspects SQLAlchemy model objects in `app/models/models.py`
- Extracts foreign key relationships from model metadata
- Generates a Mermaid entity-relationship diagram
- Outputs to `docs/er-diagram.mmd`

**Tip:** Generate the ER diagram after schema changes to visualize relationships.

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
docker build -f service-sre-virgo-data/Dockerfile -t virgo-data-service:latest .
```

**Note:** The Dockerfile must be built from the repository root because it needs access to:
- `library-python-common/` - Shared Python libraries (model generators, logging, etc.)
- `library-schemas-common/` - JSON schemas for model generation
- `service-sre-virgo-data/` - The service code itself

### Build with Version Tag

```bash
# Build with specific version tag
docker build -f service-sre-virgo-data/Dockerfile -t virgo-data-service:1.0.0 .

# Build with multiple tags
docker build -f service-sre-virgo-data/Dockerfile \
  -t virgo-data-service:latest \
  -t virgo-data-service:1.0.0 \
  .
```

### Running the Docker Container

#### Run with Environment File

```bash
# Create .env file with configuration
docker run -d \
  --name virgo-data \
  -p 8000:8000 \
  --env-file .env \
  virgo-data-service:latest
```

---

## Development Workflow

### Schema-First Development

This service follows a **schema-first** approach where all data models are defined as JSON schemas in `library-schemas-common/virgo/`, then auto-generated into Pydantic models.

#### Workflow for Adding/Modifying Entities:

1. **Define or update JSON schema** in `library-schemas-common/virgo/`
   ```bash
   # Example: editing user schema
   vi ../library-schemas-common/virgo/user.json
   ```

2. **Regenerate models**
   ```bash
   poetry run generate-pydantic-models
   poetry run generate-sqlalchemy-models
   ```
   This creates/updates files with type-safe Pydantic v2 and SQLAlchemy models in the library packages.

3. **Create Alembic migration**
   ```bash
   poetry run alembic -c migrations/alembic.ini revision --autogenerate -m "add new field to user"
   ```

4. **Review and test migration**
   ```bash
   # Check generated migration
   cat migrations/versions/00X_*.py
   
   # Test migration locally
   poetry run alembic -c migrations/alembic.ini upgrade head
   ```

5. **Implement service/endpoint logic** using generated models
   ```python
   # Services automatically use generated models from library packages
   from pydantic_generated_models import User, UserCreate, UserUpdate
   from sqlalchemy_generated_models import User as UserDB
   ```

#### Why Schema-First?

- **Single source of truth** - JSON schemas define structure once
- **Type safety** - Auto-generated models ensure validation
- **Consistency** - Same schemas used across services
- **Documentation** - Schemas serve as API documentation
- **Validation** - Automatic request/response validation
- **Database sync** - SQLAlchemy models auto-generated from schemas

#### Generated Files (Do Not Edit Manually)

⚠️ **Never edit these files directly** - they will be overwritten:
- Files in the `library-python-common/library_ai_pydantic_model_generator/pydantic_generated_models/` directory
- Files in the `library-python-common/library_ai_sqlalchemy_model_generator/sqlalchemy_generated_models/` directory

Instead, modify the source JSON schemas in `library-schemas-common/virgo/` and regenerate using:
```bash
poetry run generate-pydantic-models
poetry run generate-sqlalchemy-models
```

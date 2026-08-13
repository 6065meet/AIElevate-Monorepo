# Workflow Service

FastAPI Service for Managing and Executing Workflow Automation

## Introduction
The Workflow Service is a REST API built with FastAPI designed to handle the creation, management, and execution of automated workflows. This service provides endpoints to orchestrate complex business processes, manage workflow states, and integrate with various external systems. 

## Key Features

- **Workflow Management**: Full CRUD operations for Workflows and Settings
- **Dify Integration**: Handles Common Dify Endpoints Needed for The Bootstrap Process 

## Bootstrap Process

The service includes an automatic bootstrap process that runs during startup:

- **Plugin Installation**: Automatically installs required plugins from packages and marketplace
- **Workflow Import**: Loads and imports workflow configurations from the resources directory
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
| Data Service      | | Workflow Service |
| (FastAPI) |<------->| (FastAPI)        |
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

### Installation

1. **Prerequisites**:
   - Python 3.9+
   - Poetry (dependency management)

2. **Clone the repository**:
   ```bash
   git clone https://github.com/Ailevate-LLC/platform.git
   cd service-ai-workflow
   ```

3. **Configure Environment Variables in Core/Config.py**:
   ```python
   DATA_SERVICE_URL: Optional[str] = "http://localhost:9000"
   DIFY_SERVICE_URL: Optional[str] = "http://localhost:8000"
   ...
   ```

### Workflow Authorization

The service includes an authorization mechanism for workflows. Only workflows listed in the `AUTHORIZED_WORKFLOWS` configuration will be set to active during import.

**Configuration**:
- Set the `AUTHORIZED_WORKFLOWS` environment variable as a list of authorized workflow names
- Example: `AUTHORIZED_WORKFLOWS=["Data Processing Workflow", "Report Generator", "User Notification Flow"]`

**Workflow Import Behavior**:
All workflow imports now include bootstrap behavior by default:
- Automatic check for existing workflows by name (returns existing if found)
- API key placeholder replacement in workflow nodes
- A workflow will only be set to `active=true` if:
  1. The workflow name is in the `AUTHORIZED_WORKFLOWS` list, AND
  2. The workflow has no required variables
- Unauthorized workflows will always be imported with `active=false`
- This provides an additional security layer to control which workflows can be automatically executed

4. **Install dependencies**:
```bash
poetry install
```

5. **Generate required models** (Required before running the service):
```bash
poetry run generate-pydantic-models
```

**Important**: The service uses auto-generated Pydantic models from JSON schemas. These models are generated from the `library-python-common/library_ai_pydantic_model_generator` library and must be generated before running the service. If you try to run the service without generating models first, you will get an import error instructing you to run `poetry run generate-pydantic-models`.

6. **Run the server**:
```bash
poetry run uvicorn app.main:app --reload
```

7. **Accessing the API Documentation**:
   **Swagger UI: http://localhost:8000/docs**

### Build and Test
```bash
poetry run python -m pytest tests
```

## Project Structure

```
app
├── api
│   └── v1
│       └── endpoints
│           ├── activities.py
│           ├── audit_logs.py
│           ├── dify_users.py
│           ├── metrics.py
│           ├── plugins.py
│           ├── settings.py
│           └── workflows.py
├── core
│   └── config.py
├── main.py
├── managers
│   ├── activities.py
│   ├── audit_logs.py
│   ├── dify_initialization.py
│   ├── dify_user_manager.py
│   ├── plugins.py
│   ├── settings.py
│   └── workflows.py
├── models
│   ├── activities.py
│   ├── audit_logs.py
│   ├── dify_users.py
│   ├── plugins.py
│   ├── settings.py
│   └── workflows.py
│   # Note: Claims models are imported from library-python-common/library_ai_pydantic_model_generator
├── services
│   ├── data.py
│   ├── dify_postgres.py
│   └── dify.py
└── utils
    └── dify_sql_builders.py
```


### Overview
The architecture of this application is broken up into Endpoints, Models, Managers, Services and Utils. Endpoints are responsible for defining external interactions, the models for standards of input and output, the managers for business logic, and the servies for interacting with externals.  

Within core/config.py there are definitions of ENV vars used by the application. 

The dockerfile defines how this application is deployed, and the two YAML files are for development pipelines.

Pytest.ini is a necessary helper for pytest.
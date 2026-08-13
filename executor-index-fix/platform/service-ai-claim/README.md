# Claim Service

FastAPI Service for Managing Claims

## Introduction
The claim Service is a REST API built with FastAPI designed to handle the creation, management, and execution of claims. 

## Key Features

- **Claim Management**: Full CRUD operations for Claims 


## Global Architecture

```bash

+-------------------+ +------------------+
| Data Service      | | Claim Service    |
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
   cd service-ai-claim
   ```

3. **Configure Environment Variables in Core/Config.py**:
   ```python
   DATA_SERVICE_URL: Optional[str] = "http://localhost:9000"
   DIFY_URL: Optional[str] = "http://localhost:8000"
   ...
   ```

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
├── Dockerfile
├── README.md
├── app
│   ├── api
│   │   ├── claims.py
│   │   └── metrics.py
│   ├── core
│   │   └── config.py
│   ├── managers
│   │   └── claims.py
│   ├── models
│   │   └── claim_notes.py
│   ├── providers
│   │   └── sql.py
│   └── utils
│       ├── data_transformers.py
│       └── dify_sql_builders.py
├── main.py
├── poetry.lock
├── pyproject.toml
├── service-ai-claim.ci.yaml
└── service-ai-claim.yaml
```


### Overview
The architecture of this application is broken up into Endpoints, Models, Managers, Services and Utils. Endpoints are responsible for defining external interactions, the models for standards of input and output, the managers for business logic, and the servies for interacting with externals.  

Within core/config.py there are definitions of ENV vars used by the application. 

The dockerfile defines how this application is deployed, and the two YAML files are for development pipelines.

Pytest.ini is a necessary helper for pytest.
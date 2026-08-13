# Connection Manager

FastAPI Service for Managing Connections

## Introduction
The Connection Manager Service is a FastAPI application that acts as a layer of abstraction over the Data Service to interact specifically with the connections index in Elastic. It handles CRUD operationson connections and is used by the Tools Manager Service and the Middleware.

## Key Features

- **Document Management**: Full CRUD operations for Elasticsearch documents
- **Index Orchestration**: Create/update indices with configurable mappings
- **Search API**: Unified interface for complex Elasticsearch queries
- **Validation Layer**: Schema enforcement for document operations
- **Bulk Operations**: Efficient bulk indexing and document updates


## Global Architecture

```bash

+-------------------+ +--------------------+
| Data Service      | | Connection Service |
| (FastAPI) |<------->| (REST Clients)     |
+-------------------+ +--------------------+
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
   cd service-ai-connection-manager
   ```

3. **Configure Environment Variables in Core/Config.py**:
   ```python
    DATA_SERVICE_URL: str = "http://service-ai-data:8000"
    CONNECTION_SECRET_KEY: str = "your-secret-key"

   ...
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
│           ├── connections.py
│           └── metrics.py
├── core
│   └── config.py
├── main.py
├── managers
│   ├── connections.py
│   └── exceptions.py
├── models
│   └── connections.py
├── services
│   ├── data.py
│   └── database.py
└── utils
    └── crypto.py
```


### Overview
The architecture of this application is broken up into Endpoints, Models, Managers, Services and Utils. Endpoints are responsible for defining external interactions, the models for standards of input and output, the managers for business logic, and the servies for interacting with externals.  

Within core/config.py there are definitions of ENV vars used by the application. 

The dockerfile defines how this application is deployed, and the two YAML files are for development pipelines.

Pytest.ini is a necessary helper for pytest.
# MCP Server Service

FastMCP Applicaiton for Managing and Executing Tools

## Introduction
The MCP Server runs FastMCP and allows the LLM Service (and in the future OpenAI compliant VLLMs) tto execute remote and local tools. Tools can either be defined in the Elastic Tools index as managed by the service-ai-mcp-tools-manager or directly in python code within this service.

## Key Features

- **Dynamic Tool Registry**: Create tools on the fly from an elastic index defining their inputs and outputs
- **API and Database Request Comatability**: Standard models accepted for both CRUD operations on APIs and also queries against a variety of SQL Servers
- **Handles Many Databases**: Built to interact with pgSQL, msSQL, mySQL, and more





## Global Architecture

```bash
+-------------------+
| Connection Manager|
| (FastAPI)         |
+-------------------+
^
|
+-------------------+ +------------------+
| MCP Server        | | Tools Manager    |
| (FastAPI) |<------->| (FastAPI)        |
+-------------------+ +------------------+
|
v
+-------------------+
| LLM Service       |
| (FastAPI)         |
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
   cd service-ai-mcp-server
   ```

3. **Configure Environment Variables in Core/Config.py**:
   ```python
   DATA_SERVICE_URL: Optional[str] = "http://localhost:9000"
   DIFY_SERVICE_URL: Optional[str] = "http://localhost:8000"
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
├── core
│   └── config.py
├── main.py
├── mcp
│   ├── local_tools.py
│   ├── registrar.py
│   └── tool_builders
│       ├── api.py
│       ├── base.py
│       └── database.py
├── providers
│   ├── base.py
│   ├── sql.py
│   └── utils.py
└── services
    ├── connections.py
    └── tools.py
```


### Overview
The architecture of this application is broken up into mcp classes, which are further broken up into tool_builders. There are also providers and services. The services are used to connect to external services, the providers to handle connections the tools will make, and the tool builders to create a fastMCP tool from dynamic JSON.

Within core/config.py there are definitions of ENV vars used by the application. 

The dockerfile defines how this application is deployed, and the two YAML files are for development pipelines.

Pytest.ini is a necessary helper for pytest.
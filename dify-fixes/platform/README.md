# MaaS Platform

<p align="center">
  <a href="https://codecov.io/gh/Ailevate-LLC/platform">
    <img src="https://codecov.io/gh/Ailevate-LLC/platform/graph/badge.svg?token=MZ6JBJUZ46" alt="codecov">
  </a>
</p>

## 🧠 Overview

The **Model-as-a-Service (MaaS)** platform delivers a modular, scalable foundation for AI-powered data processing. Designed to support both **structured** and **unstructured** data, it enables insight extraction, LLM orchestration, and analytics via a set of interoperable microservices. The platform is optimized for **real-time**, **event-driven**, and **scheduled workflows**, leveraging ElasticSearch, RESTful APIs, and Kubernetes.

All services follow centralized logging and observability standards, including `/health`, `/metrics`, and `/docs` endpoints, with environment-specific secrets managed in **Azure Key Vault**.

---

## ⚙️ Key Components

---

### 1. `service-ai-gateway`

**Purpose:**
The unified entry point for all backend services.

**Responsibilities:**

- Routes requests to other services (`data`, `workflow`, `connections-manager`, `llm`, `tools-manager`).
- Acts as the central interface for frontend apps and external consumers.
- Supports Swagger UI, authentication hooks, and observability endpoints.

**Use Case:**
Provides consistent, secure, and clean access to platform capabilities.

---

### 2. `service-ai-data`

**Purpose:**
Handles CRUD operations for documents and indices in Elasticsearch.

**Responsibilities:**

- Read/write/delete documents to/from any Elasticsearch index.
- Auto-creates indices if they don't exist at write time.
- Enforces index-level namespacing for services and workflows.

**Use Case:**
Acts as the document store and metadata layer for all services.

---

### 3. `service-ai-dify-manager`

**Purpose:**
Manages dify workflow definitions and metadata associated with Dify.

**Responsibilities:**

- Communicates with **Dify's private API**, not the internal database.
- Persists workflow metadata to Elasticsearch via `service-ai-data`.
- Provides full CRUD API for managing workflows.
- Includes audit log and settings endpoints.

**Use Case:**
Centralized management of dify workflows across the platform.

---

### 4. `service-ai-executor` (Kubernetes CronJob)

**Purpose:**
Executes scheduled workflows based on Dify metadata stored in Elastic.

**Responsibilities:**

- Runs as a **Kubernetes CronJob**, triggered on an interval (e.g., hourly).
- Pulls active workflows from `service-ai-dify`.
- Sends execution requests to Dify’s API.
- Logs executions via `service-ai-data`.

**Use Case:**
Automates periodic processing of AI workflows with persistent logging.

---

### 5. `service-ai-llm`

**Purpose:**
Interfaces with internally hosted LLMs on **Tenstorrent hardware**.

**Responsibilities:**

- Receives structured prompt payloads and returns completions or tool calls.
- Uses OpenAI-compatible chat completions format.
- Supports function calling, streaming, and role-based routing.

**Use Case:**
Provides secure, high-performance LLM interaction for downstream services.

---

### 6. `service-ai-mcp-tools-manager`

**Purpose:**
Manages AI tools definitions and associated metadata.

**Responsibilities:**

- Communicates with **Data Service** and **Connection Service**.
- Persists workflow metadata to Elasticsearch via `service-ai-data`.
- Provides full CRUD API for managing workflows.
- Includes audit log and settings endpoints.


**Use Case:**
Enables tool developers to define tools agnostic to the mcp server itself in a standardized json format.

---

### 6. `service-ai-connection-manager`

**Purpose:**
Manages Connection configurations and testing validity.

**Responsibilities:**

- Communicates with **Data Service** to manage connections and configurations.
- Persists connection metadata to Elasticsearch via `service-ai-data`.
- Provides full CRUD API for managing connections.
- Includes audit log and settings endpoints.
- Facilitates testing of valid connections for both remote databases and APIs.


**Use Case:**
Enables engineers to maintain connections for organizations and easily test their validity.

---

### 7. `service-ai-claim`

**Purpose:**
Manages storage for claims and claim notes.

**Responsibilities:**

- Communicates with **Data Service** to manage claim information.
- Persists connection metadata to Elasticsearch via `service-ai-data`.
- Includes audit log and settings endpoints.


**Use Case:**
Enables the storage and management of health care claim data.

---

## 🧱 System Architecture

See updated architecture in confluence.

---

## 🚀 Setup & Installation

### 🧬 Clone the Repository

```bash
git clone https://github.com/Ailevate-LLC/platform.git
cd platform
```

---

### 📦 Install Dependencies

#### Install all NodeJS dependencies and build libraries
```bash
make cx-install
```

#### Install Python dependencies for all AI services
```bash
make ai-install
```

---

### 🔐 Configure Environment Variables

Each service expects the following environment variables to be defined via `.env` or Azure Key Vault:

- `ELASTICSEARCH_HOST`
- `DIFY_API_BASE_URL`
- `TENSTORRENT_LLM_URL`
- `AZURE_KEYVAULT_NAME`
- `WORKFLOW_CRON_INTERVAL`
- `LOG_LEVEL`
- (others depending on service)

---

### 🧪 Local Development

#### Start the development stack
```bash
make cx-start-dev
```

#### Run code checks
```bash
make cx-check-code
```

#### Build resources
```bash
make cx-build-resources
```

#### View all available commands
```bash
make help
```

#### Manual service startup (alternative)

```bash
# Connect to service-ai-gateway
kubectl port-forward -n ai svc/service-ai-gateway 8000:8000

# Run individual Python services
poetry run python -m service-ai-gateway.main
poetry run python -m service-ai-data.main
poetry run python -m service-ai-llm.main
poetry run python -m service-ai-dify-manager.main
poetry run python -m service-ai-claim.main
poetry run python -m service-ai-mcp-tools-manager.main
poetry run python -m service-ai-connection-manager.main

# Simulate CronJob locally
poetry run python -m service-ai-executor.main
```

---

## 📊 Observability & Monitoring

Each service exposes the following endpoints:

- `/health` – Kubernetes probe-compatible
- `/metrics` – Prometheus-style metrics (linked to centralized Grafana dashboards)
- `/docs` – Swagger UI for contract-based development

All logs are emitted as **structured JSON**, and routed to the centralized logging pipeline (e.g., Grafana Loki or Elastic).

---

## ✅ Development Guidelines

### 🔧 Code Standards

- Follows **PEP 8**
- File headers with author/date/description
- Common logging and error-handling patterns shared across services

### 🔍 Testing

All services include:

- Unit tests (`tests/`)
- Run with:

```bash
poetry run python -m pytest
```

---

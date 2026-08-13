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

## 🚀 Setup & Installation

### 🧬 Clone the Repository

```bash
git clone https://github.com/Ailevate-LLC/platform.git
cd platform
```

### 📦 Install Dependencies

```bash
# Install all NodeJS and Python services/libs dependencies
make install

# OR only NodeJS services/libs dependencies
make cx-install

# OR only Python services/libs dependencies
make ai-install
```

### 🧪 Local Development

For local development, use the start scripts with LocalStack (see [`resource-cx/localstack`](resource-cx/localstack/README.md)), which allows you to run the stack with different presets targeting specific environments.

```bash
make stack-start PRESET=<cx | ai | default | offline | offline-relational> ENV=<dev | staging | test>

# Examples:
make stack-start                              # Show required args and preset descriptions
make stack-start PRESET=cx ENV=dev            # Start CX services only, targeting dev
make stack-start PRESET=ai ENV=dev            # Start AI services (Python), targeting dev
make stack-start PRESET=offline ENV=dev       # Start local Docker infra, LocalAKV, and local apps
make stack-start PRESET=offline-relational ENV=dev # Offline mode with relational data service
make stack-start PRESET=default ENV=staging   # Start all services, targeting staging
make stack-stop                               # Stop the development stack
```

```bash
make cx-build-resources                       # Build CX resources
make help                                     # See available commands
```

For advanced usage, see [localstack README](resource-cx/localstack/README.md).

---

## ⚙️ Key Components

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

### 3. `service-ai-executor` (Kubernetes CronJob)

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

### 4. `service-ai-llm`

**Purpose:**
Interfaces with internally hosted LLMs on **Tenstorrent hardware**.

**Responsibilities:**

- Receives structured prompt payloads and returns completions or tool calls.
- Uses OpenAI-compatible chat completions format.
- Supports function calling, streaming, and role-based routing.

**Use Case:**
Provides secure, high-performance LLM interaction for downstream services.

---

### 5. `service-ai-mcp-tools-manager`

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

See updated architecture in Confluence.

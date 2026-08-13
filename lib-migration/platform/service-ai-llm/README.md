# LLM Service

FastAPI Service for Real-Time GPT-Based Chat and Tool Invocation

## Introduction

The LLM Service is a FastAPI microservice designed to provide real-time GPT-based chat functionality through WebSockets and HTTP. This service manages multiple WebSocket connections, integrates with a vLLM server for fast inference, and supports dynamic tool invocation and message parsing.

## Key Features

* **WebSocket & HTTP Chat Interface**: Real-time GPT conversations via WebSocket and HTTP endpoints.
* **vLLM Integration**: Connects to a high-performance vLLM backend for fast GPT responses.
* **Tool Invocation**: Parses and routes tool requests via structured prompts.
* **Metrics Tracking**: Captures performance and usage metrics for analysis.
* **Connection Handling**: Supports multiple concurrent users through an internal connection manager.

---

## Global Architecture

```bash
                    +---------------------+
                    |   Tools Service     |
                    |     (FastAPI)       |
                    +----------^----------+
                               |
+-----------------+     +-----+-----+     +---------------------+
| Connections Svc |<--->| LLM Svc  |<---> |   vLLM Server       |
|   (FastAPI)     |     | (FastAPI)       |   (Inference API)   |
+-----------------+     +-----------+     +---------------------+
```

---

## Getting Started

### Installation

1. **Prerequisites**:

   * Python 3.9+
   * Poetry (dependency management)

2. **Clone the repository**:

   ```bash
   git clone https://github.com/Ailevate-LLC/platform.git
   cd service-ai-llm
   ```

3. **Configure Environment Variables in Core/Config.py**:

   ```python
   VLLM_SERVER_URL: Optional[str] = "http://localhost:8080"
   TOOLS_SERVICE_URL: Optional[str] = "http://localhost:9001"
   CONNECTIONS_SERVICE_URL: Optional[str] = "http://localhost:9002"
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
   **Swagger UI: [http://localhost:8000/docs](http://localhost:8000/docs)**

---

### Build and Test

```bash
poetry run python -m pytest tests
```

---

## Project Structure

```
app
├── api
│   └── v1
│       └── endpoints
│           ├── chat.py
│           ├── gpt.py
│           ├── metrics.py
│           └── tools.py
├── core
│   └── config.py
├── main.py
├── managers
│   └── gpt.py
├── models
│   ├── gpt_models.py
│   └── message.py
├── services
│   ├── gpt.py
│   └── mcp.py
└── utils
    └── tool_parser.py
```

---

### Overview

The architecture of this application is broken up into Endpoints, Models, Managers, Services, and Utils. Endpoints define external interfaces, Models set the data standards, Managers contain business logic, and Services handle external integrations such as GPT and Tool APIs.

Environment variables are defined in `core/config.py`.

The `Dockerfile` defines how the service is built and deployed. The pipeline YAMLs support continuous integration and deployment during development.

`pytest.ini` is included to support test discovery and configuration for the test suite.

---

Let me know if you'd like this saved to a file or if there are any tweaks you'd like!

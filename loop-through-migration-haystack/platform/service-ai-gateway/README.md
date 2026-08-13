# Gateway Service

FastAPI Proxy Service for Forwarding Connections to Internal Services

## Introduction
The AI Gateway Service acts as the centralized API gateway, managing routing, authentication, and security for all backend services. It ensures secure and efficient communication between external clients and internal services.



## Global Architecture

```bash

+-------------------+ +--------------------+
| Gateway Service   | | Internal Services  |
| (FastAPI) |<------->| (FastAPI Clients)  |
+-------------------+ +--------------------+
|
v
+-------------------+
| External Services |
|                   |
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
   cd service-ai-gateway-service
    ```

3. **Configure Environment Variables in Core/Config.py**:
   ```python
    CLAIMS_ANALYTICS_SERVICE_URL: str = ""
    DATA_SERVICE_URL: str = ""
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
├── models
│   └── models.py
└── utils
    ├── http_client.py
    ├── openapi_utils.py
    ├── proxy_handler.py
    └── router_factory.py
```


### Overview
The architecture is broken up into utils, models, and what is defined in main. This application forwards requests, as and such has little functionality on it's own.

Within core/config.py there are definitions of ENV vars used by the application. 

The dockerfile defines how this application is deployed, and the two YAML files are for development pipelines.

Pytest.ini is a necessary helper for pytest.
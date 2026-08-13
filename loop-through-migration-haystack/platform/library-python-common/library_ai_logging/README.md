📌 **Purpose:**  
This package provides a **centralized logging utility** for all services in the **Ailevate monorepo**.  
It ensures **uniform logging structure** across all applications using `structlog` under the hood.

---

## **📌 Features**
✔ **Standardized Logging Format** – Enforces a consistent structure for logs across all services.  
✔ **Built on `structlog`** – Efficient, structured, and human-readable logging.  
✔ **Easily Integrates with Any Service** – Simplifies logging setup for all microservices in the monorepo.  
✔ **Configurable Log Levels** – Supports `DEBUG`, `INFO`, `WARNING`, `ERROR`, `CRITICAL`.  
✔ **JSON-Formatted Logs** – Optimized for centralized log aggregation and analysis.  
✔ **Seamless Integration with Python Logging** – Works with FastAPI, Flask, or any other Python app.  

---

## **🚀 Installation**
Since this package is part of the **Ailevate monorepo**, install it as an **editable dependency**:

```sh
poetry add ../library-python-common/library_ai_logging --develop
```
Or manually add it to your `pyproject.toml`:
```toml
[tool.poetry.dependencies]
core-library-ai-logging = { path = "../library-python-common/library_ai_logging", develop = true }
```

Run:
```sh
poetry install
```

---

## **📌 Usage**
### **1️⃣ Import the Logging Utility**
In any microservice (e.g., `service-ai-worker`), import and configure logging:

```python
from core.library_ai_logging.logging_config import setup_logging
import structlog

setup_logging()  # Ensure logging is configured

log = structlog.get_logger()

log.info("Service started successfully", service="service-ai-worker")
```

---

## **📌 Log Output Format**
All logs follow **Ailevate's standard structure**, ensuring consistency:

```json
{
  "timestamp": "2025-03-07T12:34:56.789Z",
  "level": "INFO",
  "service": "service-ai-worker",
  "message": "Service started successfully",
  "requestId": "123e4567-e89b-12d3-a456-426614174000",
  "metadata": {
    "user_id": "42"
  }
}
```

---

## **📌 Configuration**
### **Set Log Level**
Modify the `LOG_LEVEL` environment variable:
```sh
export LOG_LEVEL=DEBUG  # Unix
$env:LOG_LEVEL = "DEBUG"  # Windows PowerShell
```

### **Enable/Disable JSON Logging**
By default, logs are JSON-formatted. To disable JSON logging:
```python
setup_logging(use_json=False)
```

---

## **📌 Extending the Logging Utility**
To customize logging (e.g., add a new processor for structured logs), modify `logging_config.py`:

```python
def setup_logging():
    structlog.configure(
        processors=[
            structlog.processors.TimeStamper(fmt="iso"),
            structlog.processors.JSONRenderer()
        ]
    )
```

---

## **📌 Contributing**
1. Clone the **Ailevate monorepo**:
   ```sh
   git clone https://github.com/ailevate/platform.git
   cd platform/library-python-common/library_ai_logging
   ```
2. Create a new feature branch:
   ```sh
   git checkout -b feature/log-enhancement
   ```
3. Make changes and test:
   ```sh
   poetry run pytest
   ```
4. Submit a PR to `main`.

---

## **📌 License**
This package is proprietary and part of **Ailevate's internal infrastructure**.  

---

📌 **Need Help?**  
Reach out to the **#logging** channel in Slack or contact the **Platform Engineering Team**. 🚀

---

## **🆕 Recent Updates (OpenTelemetry Integration)**

### **✨ New Features**
✔ **OpenTelemetry Integration** – Automatically captures `trace_id` and `span_id` from active spans  
✔ **Enhanced Type Safety** – Full type hints for better development experience  
✔ **FastAPI Error Handling** – Optional global error handlers with structured logging  
✔ **Improved Testing** – Comprehensive test suite with 100% coverage for core functionality  
✔ **Modern Dependencies** – Updated to use latest OpenTelemetry APIs  

### **🔄 Updated Usage with OpenTelemetry**
```python
from library_ai_logging import setup_logging
from opentelemetry import trace

# Initialize logger
logger = setup_logging('my-service')

# Logs will automatically include trace_id and span_id when in an active span
with trace.get_tracer(__name__).start_as_current_span('operation'):
    logger.info('Processing request', extra={'userId': 'user123'})
    # Output includes: trace_id, span_id, timestamp, level, message, service, requestId, userId, metadata
```

### **🛠️ FastAPI Integration (Optional)**
```python
from fastapi import FastAPI
from library_ai_logging import GlobalErrorHandler

app = FastAPI()
error_handler = GlobalErrorHandler('my-api')
error_handler.register_error_handlers(app)
```

### **🆕 FastAPI/Uvicorn JSON Logging**
Configure FastAPI and Uvicorn to output JSON logs in the same format as the library:

```python
from fastapi import FastAPI
from library_ai_logging import setup_logging, configure_fastapi_json_logging

# IMPORTANT: Call this BEFORE starting your FastAPI app
configure_fastapi_json_logging("service-ai-gateway")

# Set up application logging
logger = setup_logging("service-ai-gateway")

app = FastAPI()

@app.get("/")
async def root():
    logger.info("Root endpoint accessed")
    return {"message": "Hello World"}

# Now both application logs and Uvicorn logs will be in JSON format:
# {"service": "service-ai-gateway", "event": "Application startup complete", "timestamp": "2025-07-30T10:18:00.123Z", "level": "INFO", ...}
# {"service": "service-ai-gateway", "event": "192.168.1.45:38454 - \"GET / HTTP/1.1\" 200 OK", "timestamp": "2025-07-30T10:18:01.456Z", "level": "INFO", ...}
```

**Key Benefits:**
- ✅ Uvicorn access logs match your application log format
- ✅ All logs are consistently structured as JSON
- ✅ Easy to parse and analyze in log aggregation systems
- ✅ Automatic OpenTelemetry trace/span ID inclusion when available

### **📋 Required Fields (Auto-Generated)**
Every log entry now automatically includes:
- `timestamp`: ISO format with timezone (replaces UTC+Z format)
- `level`: Log level (INFO, ERROR, etc.)
- `message`: The log message
- `service`: Service name (required during setup)
- `requestId`: UUID v4 (auto-generated if not provided)
- `userId`: User identifier (None if not provided)
- `metadata`: Additional structured data (empty dict if not provided)
- `trace_id`: OpenTelemetry trace ID (32-hex format, when available)
- `span_id`: OpenTelemetry span ID (16-hex format, when available)

### **🧪 Development & Testing**
```bash
# Install dependencies
poetry install

# Run tests with coverage
poetry run pytest -v --cov=library_ai_logging

# Run linting
poetry run ruff check .
poetry run ruff format .

# Install pre-commit hooks
poetry run pre-commit install
```


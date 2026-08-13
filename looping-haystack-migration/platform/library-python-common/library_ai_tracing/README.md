# FastAPI OpenTelemetry Tracing

**Minimal OpenTelemetry tracing setup for FastAPI applications.**

A lightweight library that provides simple OpenTelemetry instrumentation for FastAPI services in the Ailevate monorepo.

## Installation

```bash
poetry add ../library-python-common/library_ai_tracing --develop
```

## Usage

### Basic Setup

```python
from fastapi import FastAPI
from library_ai_tracing import setup_tracing

app = FastAPI(title="My Service")

# Setup tracing with environment variables
setup_tracing(app)
```

### Custom Configuration

```python
from fastapi import FastAPI
from library_ai_tracing import setup_tracing

app = FastAPI(title="My Service")

# Setup tracing with custom values
setup_tracing(
    app,
    service_name="my-ai-service",
    service_namespace="ai-services", 
    deployment_environment="production",
    otel_endpoint="http://otel-collector.monitoring:4317"
)
```

## Environment Variables

Configure via environment variables:

```bash
OTEL_SERVICE_NAME=my-service
OTEL_SERVICE_NAMESPACE=ai-services
OTEL_DEPLOYMENT_ENVIRONMENT=production
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4317
```

## API

### `setup_tracing(app, **kwargs)`

Setup OpenTelemetry tracing for a FastAPI application.

**Parameters:**
- `app: FastAPI` - FastAPI application instance
- `service_name: str` - Service name (default: from `OTEL_SERVICE_NAME`)
- `service_namespace: str` - Service namespace (default: from `OTEL_SERVICE_NAMESPACE`) 
- `deployment_environment: str` - Environment (default: from `OTEL_DEPLOYMENT_ENVIRONMENT`)
- `otel_endpoint: str` - OTLP endpoint (default: from `OTEL_EXPORTER_OTLP_ENDPOINT`)
- `insecure: bool` - Use insecure connection (default: `True`)

## Example Integration

Replace your existing tracing code:

```python
# Before (manual setup)
def setup_tracing(app: FastAPI) -> None:
    provider = TracerProvider(resource=TRACING_ATTRIBUTES)
    trace.set_tracer_provider(provider)
    otlp_exporter = OTLPSpanExporter(endpoint=settings.OTEL_AGENT_URL, insecure=True)
    provider.add_span_processor(BatchSpanProcessor(otlp_exporter))
    FastAPIInstrumentor().instrument_app(app)

# After (using library)
from library_ai_tracing import setup_tracing
setup_tracing(app)
```

That's it! 🚀

## Development

### Running Tests

```bash
# Install development dependencies
poetry install

# Run tests
poetry run pytest

# Run tests with coverage
poetry run pytest --cov=library_ai_tracing --cov-report=term-missing

# Run tests in verbose mode
poetry run pytest -v
```

### Code Formatting

```bash
# Format code with black
poetry run black .
```
### **Programmatic Configuration**
```python
from library_ai_tracing import setup_tracing

# Setup tracing with environment variables
setup_tracing(app)
```

---

## **📌 Automatic Instrumentation**
The library automatically instruments your FastAPI application:

| Component | Description | What's Traced |
|-----------|-------------|---------------|
| **FastAPI** | HTTP requests/responses | All endpoints, middleware, dependencies |
| **Request/Response** | HTTP details | Method, URL, status code, headers |
| **Error Handling** | Exceptions | Automatic exception recording in spans |

---

## **📌 Manual Tracing**
### **Function Decorators**
```python
from library_ai_tracing import trace_async, trace_sync

@trace_sync(name="data_validation", attributes={"validator": "user_data"})
def validate_user_data(data: dict) -> bool:
    # Validation logic
    return True

@trace_async(name="database_operation", attributes={"table": "users"})
async def fetch_user(user_id: str):
    # Database operation
    return user_data
```

### **Context Managers**
```python
from library_ai_tracing.tracing import TraceContext, add_span_attributes, add_span_event

def process_business_logic():
    with TraceContext("business_processing") as span:
        add_span_event("processing_started")
        
        # Business logic here
        result = perform_calculation()
        
        add_span_attributes(
            calculation_result=result,
            processing_time="100ms"
        )
        
        add_span_event("processing_completed")
        return result
```

### **Custom Tracer**
```python
from library_ai_tracing import get_tracer

tracer = get_tracer("my-service", "1.0.0")

def custom_operation():
    with tracer.start_as_current_span("custom-operation") as span:
        span.set_attribute("custom.attribute", "value")
        span.add_event("Operation started")
        # Your code here
        span.add_event("Operation completed")
```

---

## **📌 Integration Examples**
### **Complete FastAPI Application**
```python
from fastapi import FastAPI, HTTPException
from library_ai_tracing import setup_fastapi_tracing, trace_async
from library_ai_tracing.tracing import add_span_attributes, get_current_trace_id

app = FastAPI(title="User Service")

# Setup OpenTelemetry tracing
setup_fastapi_tracing(app)

@app.get("/users/{user_id}")
@trace_async(name="get_user_endpoint", attributes={"operation": "read"})
async def get_user(user_id: str):
    # Add custom attributes to the current span
    add_span_attributes(
        user_id=user_id,
        operation_type="user_retrieval"
    )
    
    # Get trace ID for correlation
    trace_id = get_current_trace_id()
    
    # Your business logic here
    user_data = await fetch_user_data(user_id)
    
    return {"user_id": user_id, "trace_id": trace_id[:8]}

@trace_async(name="fetch_user_data", attributes={"source": "database"})
async def fetch_user_data(user_id: str):
    # Simulate database fetch
    return {"id": user_id, "name": f"User {user_id}"}
```

### **Error Handling with Tracing**
```python
from library_ai_tracing.tracing import add_span_event, set_span_status
from opentelemetry.trace import StatusCode

@app.get("/process/{item_id}")
@trace_async(name="process_item")
async def process_item(item_id: str):
    try:
        add_span_event("processing_started")
        result = await complex_processing(item_id)
        add_span_event("processing_completed")
        return result
    except Exception as e:
        add_span_event("error_occurred", {"error": str(e)})
        set_span_status(StatusCode.ERROR, str(e))
        raise HTTPException(status_code=500, detail="Processing failed")
```

---

## **📌 Span Context Utilities**
Access span information and add metadata:

```python
from library_ai_tracing.tracing import (
    get_current_trace_id,
    get_current_span_id,
    add_span_attributes,
    add_span_event
)

def business_function():
    # Get trace/span IDs for logging correlation
    trace_id = get_current_trace_id()
    span_id = get_current_span_id()
    
    # Add business-specific attributes
    add_span_attributes(
        user_id="12345",
        request_size=1024,
        business_unit="sales"
    )
    
    # Add processing events
    add_span_event("validation_started")
    # ... validation logic ...
    add_span_event("validation_completed", {"status": "success"})
```

---

## **📌 Best Practices**
1. **Setup tracing early** in your FastAPI application lifecycle
2. **Use meaningful span names** that describe business operations
3. **Add relevant attributes** for better observability and debugging
4. **Don't over-instrument** - focus on critical business paths
5. **Use sampling** in high-traffic production environments (set `OTEL_TRACES_SAMPLER_ARG`)
6. **Include correlation IDs** in your API responses for easier debugging
7. **Add business context** to spans, not just technical details

---

## **📌 Environment-Specific Configuration**
### **Development**
```bash
OTEL_SERVICE_NAME=my-service
OTEL_DEPLOYMENT_ENVIRONMENT=development
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317
OTEL_TRACES_SAMPLER_ARG=1.0  # Trace everything in dev
```

### **Production**
```bash
OTEL_SERVICE_NAME=my-service
OTEL_DEPLOYMENT_ENVIRONMENT=production
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector.monitoring:4317
OTEL_TRACES_SAMPLER_ARG=0.1  # Sample 10% in production
OTEL_EXPORTER_OTLP_HEADERS=authorization=Bearer production-token
```

---

## **📌 Troubleshooting**
### **Common Issues**
- **No traces appearing**: Check `OTEL_EXPORTER_OTLP_ENDPOINT` and network connectivity
- **High overhead**: Reduce sampling rate with `OTEL_TRACES_SAMPLER_ARG`
- **Missing spans**: Ensure `setup_fastapi_tracing(app)` is called after creating FastAPI app

### **Debug Mode**
Enable debug logging to troubleshoot issues:
```python
import logging
logging.getLogger("opentelemetry").setLevel(logging.DEBUG)
```

### **Verify Setup**
```python
from opentelemetry import trace

# Check if tracing is properly configured
tracer_provider = trace.get_tracer_provider()
print(f"Tracer provider: {tracer_provider}")

# Create a test span
tracer = trace.get_tracer("test")
with tracer.start_as_current_span("test-span"):
    print("Test span created successfully")
```

---

## **📌 Contributing**
1. Clone the **Ailevate monorepo**:
   ```sh
   git clone https://github.com/ailevate/platform.git
   cd platform/library-python-common/library_ai_tracing
   ```
2. Create a new feature branch:
   ```sh
   git checkout -b feature/tracing-enhancement
   ```
3. Make changes and test:
   ```sh
   poetry run pytest
   poetry run black .
   poetry run isort .
   ```
4. Submit a PR to `main`.

---

## **📌 License**
This package is proprietary and part of **Ailevate's internal infrastructure**.

---

📌 **Need Help?**  
Reach out to the **#observability** channel in Slack or contact the **Platform Engineering Team**. 🚀

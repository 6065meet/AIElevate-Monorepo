# {{ cookiecutter.project_name }}

{{ cookiecutter.description }}

## Installation

Install dependencies using Poetry:

```bash
poetry install
```

## Configuration

Copy the example environment file and configure your settings:

```bash
cp .env.example .env
```

Update the `.env` file with your specific configuration values:

```bash
# OpenTelemetry Configuration
OTEL_SERVICE_NAME={{ cookiecutter.project_slug }}
OTEL_SERVICE_NAMESPACE=ai-services
OTEL_DEPLOYMENT_ENVIRONMENT=development
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317
```

## Running the Application

```bash
# Development
poetry run uvicorn app.main:app --reload

# Production
poetry run uvicorn app.main:app --host 0.0.0.0 --port 8000
```

## OpenTelemetry Tracing

This service uses the `library-ai-tracing` library for OpenTelemetry instrumentation. Tracing is automatically configured and enabled. All FastAPI endpoints will be automatically traced.

## Development

### Running Tests

```bash
poetry run pytest
```

### Code Formatting

```bash
poetry run ruff format
poetry run ruff check --fix
```

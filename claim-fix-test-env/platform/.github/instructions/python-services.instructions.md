---
applyTo:
  - "service-ai-*/**"
  - "service-sre-virgo-api/**"
  - "service-sre-virgo-data/**"
  - "library-python-common/**"
---

# Python Service Standards

## Development Workflow

1. **Make changes** to code
2. **Type check** (fast): `poetry run mypy app/`
3. **Run tests**: `poetry run pytest` or `poetry run pytest --cov=app`
4. **Lint before committing**: Pre-commit hooks run automatically (Black + Ruff), or manually:
   - Format: `poetry run black app/ tests/`
   - Lint: `poetry run ruff check app/ tests/ --fix`
5. **Create PR**: Use `.github/PULL_REQUEST_TEMPLATE.md` (auto-populated by GitHub)

## Tools (configured in `pyproject.toml`)

- **Poetry** — Dependency management; local libs use `path = "../library-python-common/...", develop = true`
- **Ruff** — Linting + import sorting (line-length 88, isort enabled)
- **Black** — Formatting (line-length 88, pre-commit hook enforced)
- **mypy** — Type checking (strict mode encouraged)
- **pytest** — Testing with `pytest-asyncio`, `pytest-cov` (target >80%)

## FastAPI Patterns

- App initialization: `app/main.py` with `setup_logging()`, `setup_tracing()`, `GlobalErrorHandler`
- Routes: `app/api/v1/endpoints/{domain}.py` with APIRouter
- Config: `pydantic-settings` BaseSettings in `app/config.py`
- Models: Pydantic schemas in `app/models/`

## Required Library Imports

```python
from library_ai_logging.logging_config import setup_logging
from library_ai_logging.error_handler import GlobalErrorHandler
from library_ai_tracing import setup_tracing
from library_ai_data_client.data_service_client import DataServiceClient
```

## Elasticsearch via `service-ai-data`

- **Never query Elasticsearch directly** — use `DataServiceClient`
- Index CRUD: `client.create_document()`, `client.get_document()`, `client.search()`
- Index naming: Use `main_` prefix for production indices
- Auto-create indices: `service-ai-data` creates missing indices on first write

## Testing

- Fixtures in `tests/conftest.py` (async fixtures use `@pytest_asyncio.fixture`)
- Mock external services (Elastic, Azure KV) with `pytest-mock`
- Run: `poetry run pytest --cov=app` or `make ai-test`

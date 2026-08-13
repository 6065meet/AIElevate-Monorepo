# service-ai-feature-flag

Facade service for feature flag evaluation.

## Endpoints

- `GET /health`
- `GET /metrics`
- `POST /api/v1/feature-flags/evaluate`
- `POST /api/v1/feature-flags/evaluate-batch`

## Environment Variables

- `SERVICE_NAME` (default: `service-ai-feature-flag`)
- `LAUNCHDARKLY_SDK_KEY`
- `AILEVATE_CUSTOMER_ENVIRONMENT` (default: `local`)
- `RETRY_ATTEMPTS` (default: `3`)
- `RETRY_BASE_DELAY_MS` (default: `100`)
- `RETRY_MAX_DELAY_MS` (default: `500`)
- `DEFAULT_FLAG_FALLBACKS` (JSON object string)

## Local Run

```bash
poetry install
poetry run uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1
```

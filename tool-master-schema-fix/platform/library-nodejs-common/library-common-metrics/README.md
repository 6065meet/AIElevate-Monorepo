# library-common-metrics

A small Prometheus metrics toolkit for Node.js/Express services.

## Intro

- Adds standard HTTP metrics middleware.
- Exposes `/metrics` for Prometheus scraping.
- Includes HTTP and runtime gauges.

## How to use

```ts
import express from 'express'
import { createCommonMetrics } from 'library-common-metrics'

const app = express()

const metrics = createCommonMetrics({
  appName: 'claims-service',
  prefix: 'claims_service_',
  metricsPath: '/metrics'
})

app.use(metrics.requestMetricsMiddleware)
app.use(metrics.metricsEndpointMiddleware)

app.get('/health', (_request, response) => {
  response.send({ ok: true })
})
```

Minimal config example:

```ts
createCommonMetrics({
  appName: 'my-service',
  prefix: 'my_service_',
  metricsPath: '/metrics'
})
```

Notes:

- `prefix` must use Prometheus-safe characters only (`[a-zA-Z0-9_:]`).
- Keep labels low-cardinality (`method`, `status`, normalized `route`).

## Expose metrics (high level)

- `requestMetricsMiddleware` tracks request count, latency, and in-flight requests (error rates can be derived from `status` labels).
- `metricsEndpointMiddleware` serves the Prometheus payload on `GET /metrics`.
- Route labels are normalized to avoid cardinality blow-ups (e.g. `/claims/123` -> `/claims`).
- Optional runtime metrics are available (CPU ratio, memory gauges, app start time).

## Observability confs

Local Prometheus + Grafana files are under `grafana/`:

- `grafana/docker-compose.observability.yml`
- `grafana/prometheus.yml`
- `grafana/provisioning/`
- `grafana/dashboards/`

Run locally:

```bash
cd grafana
docker compose -f docker-compose.observability.yml up -d
```

Access:

- Prometheus: `http://localhost:9090`
- Grafana: `http://localhost:3001` (`admin` / `admin`)

Stop:

```bash
cd grafana
docker compose -f docker-compose.observability.yml down
```

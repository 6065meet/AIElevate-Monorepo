# Localstack (PM2)

Local development stack managed by PM2, a services manager. It starts all services and infrastructure dependencies in one command.

## Prerequisites

- `kubectl` configured with access to the target cluster
- `docker` running (for Redis, local Elasticsearch, local PostgreSQL, and Ollama presets)
- `python` / `poetry`
- `node` / `npm`
- `az` (Azure CLI)

When Redis is enabled in a preset, localstack also starts Redis Commander for convenience at `http://localhost:6380`.
You can also preload simple Redis string keys at startup with `redis.seedEntries` in a custom preset.

When Ollama is enabled in a preset, localstack starts Ollama at `http://localhost:11434` and pulls the configured model into a persistent Docker volume. The first run may require network access for the Docker image and model download; later runs can use the locally cached image and model.

For `service-ai-connection-manager` to be able to test NextGen SQL connection:

- ODBC Driver 18 for SQL Server (at your OS level)

For Azure CLI, make sure you are logged in and that the expected AKS contexts are merged into your kubeconfig.
By default localstack uses customer `ailevate` and contexts named `<customer>-<env>-platform` and `<customer>-<env>-elastic`.
You can switch customer with `--customer <name>`.
If you need to run localstack against a customer other than `ailevate`, request BTG (Break The Glass) access first on `virgo.ailevate.com`.
Non-`ailevate` customers are currently supported only with `--preset cx --env prod`.
In that hybrid mode, localstack still port-forwards the target customer prod cluster, but `SEND_GRID_API_KEY`, `LAUNCHDARKLY_SDK_KEY`, and `VITE_AG_GRID_LICENSE_KEY` are fetched from `ailevate-dev-platform`.

Examples for the default `ailevate` customer:

```bash
az login

az aks get-credentials --resource-group ailevate-staging --name ailevate-staging-platform
az aks get-credentials --resource-group ailevate-staging --name ailevate-staging-elastic

az aks get-credentials --resource-group ailevate-test --name ailevate-test-platform
az aks get-credentials --resource-group ailevate-test --name ailevate-test-elastic

az aks get-credentials --resource-group ailevate-dev --name ailevate-dev-platform
az aks get-credentials --resource-group ailevate-dev --name ailevate-dev-elastic
```

## Install

To install all Node and Python dependencies for the whole platform monorepo, two convenient `make` commands are available at the root of the project:

```bash
make cx-install
make ai-install

# Or
make install
```

Additional `make` commands are available as shortcuts for localstack npm aliases.
See commands starting with `make stack-`.

## Run

Localstack can target a platform environment (`dev`, `staging`, `test`, or `prod`) and uses `presets` for different configurations.

Presets are available in the `src/presets` folder. You can create your own preset by naming it `custom-<text>.ts`.

### Presets

Available presets are:

- **default**: Broad local CX and AI development with remote data stores. Runs all app services locally, including service-ai-feature-flag, starts Redis locally, port-forwards Elasticsearch, and seeds LocalAKV from AKV.
- **default-local**: Broad local development without remote ES/Postgres. Runs CX and AI services locally, including service-ai-feature-flag, with local Docker Elasticsearch, Postgres, Redis, and LocalAKV.
- **cx**: CX-only frontend/API development. Runs CX services locally and port-forwards service-ai-gateway; does not start local infrastructure or other AI services.
- **cx-local**: Full local CX work with core AI data services. Runs CX apps, service-ai-gateway, service-ai-feature-flag, service-ai-connection-manager, service-ai-data, and service-ai-relational-data locally with local Docker Elasticsearch, Postgres, Redis, and LocalAKV.
- **ai**: AI-service development without CX services. Runs AI services locally, including service-ai-feature-flag, starts Redis locally, port-forwards Elasticsearch from the selected environment, and connects to external Azure Postgres using the real AKV host.
- **offline**: Mostly offline full-stack work with `service-ai-data`. Runs CX and AI services locally with local Docker infrastructure, LocalAKV, and Ollama; app processes use local env values at runtime.
- **offline-relational**: Mostly offline full-stack work with relational data. Runs CX and AI services locally through `service-ai-relational-data` instead of `service-ai-data`, with local Docker infrastructure, LocalAKV, and Ollama.
- **onboarding**: Testing the onboarding recovery flow. Runs the local stack with local Docker infrastructure and intentionally wrong Elasticsearch credentials so the product enters onboarding.

When a preset runs ElasticSearch with `enabled: 'localDocker'`, localstack
stores data in Docker volume `localstack-elasticsearch-data`. By default,
`stack:stop` removes that volume so search indices and mappings are rebuilt
from the current service code instead of being carried over from a previous
local run. Use `RETAIN_ELASTIC_STATE=1 make stack-stop` or pass
`--retain-elastic-state` to the npm stop command to keep the volume. In local
Docker ElasticSearch mode, localstack also gives `service-ai-data` a fresh local
`AILEVATE_CUSTOMER_BUILD_ID` so bootstrap does not reuse an old Redis ready
marker for the recreated ElasticSearch container.

When a preset runs PostgreSQL with `enabled: 'localDocker'`, localstack starts
a PostgreSQL 16 container with database `relational_db` and seeds LocalAKV with
`postgres-host`, `postgres-port`, `postgres-user`, `postgres-password`, and
`postgres-database` so `service-ai-relational-data` can configure itself through
the same product setup path used by fresh installs.

### Quick start

```bash
# Install localstack Node dependencies (or make cx-install command at the root)
npm ci

# Show required args and available preset descriptions
npm run stack:build:start

# Build and start with explicit preset/environment
npm run stack:build:start -- --preset cx --env staging

# Build and start for a different customer target
npm run stack:build:start -- --preset cx --customer wacocardi --env prod

# Supported non-ailevate mode
npm run stack:build:start -- --preset cx --customer wacocardi --env prod

# Build and start with a custom preset
npm run stack:build:start -- --preset custom-myownconfig --env dev

# Build and start full offline mode
npm run stack:build:start -- --preset offline --env dev

# Build and start offline mode with relational data service
npm run stack:build:start -- --preset offline-relational --env dev

```

### Two-step

```bash
# 1) Build localstack configuration
npm run stack:build -- --preset <preset> --env <env>

# 2) Start from the built configuration
npm run stack:start
```

### Partial start/status

When you only need a subset of the generated PM2 apps for debugging, you can target them by PM2 app name with `--only`.

Examples:

```bash
# Build and start only selected generated apps
npm run stack:build:start:only -- --preset default --env dev --only ai-data,localakv

# Show status only for selected generated apps
npm run stack:status -- --only ai-data,localakv

# Root Makefile shortcuts
make stack-start-only SERVICES=ai-data,localakv
make stack-status-only SERVICES=ai-data,localakv
```

### Replicas (local multi-pod simulation)

For local Node and Python services in `enabled: 'local'` mode, you can set an optional `replicas` field in presets.

Example:

```ts
serviceAiData: {
  enabled: 'local',
  url: 'http://localhost:8002',
  debugPort: '5679',
  replicas: 3
}
```

Behavior:

- `replicas: 1` (default): one PM2 process, service binds the configured base port.
- `replicas > 1`: localstack spawns multiple PM2 replica processes and adds one HAProxy process (`<service>-lb`) that exposes the base port.
- Replica ports use `+100` stepping for easier reasoning and fewer collisions when scaling:
: service ports `8002 -> 8102 -> 8202 ...`
: debug ports `5679 -> 5779 -> 5879 ...`

Load balancing strategy for replicas is HAProxy `balance random`.

### Startup dependencies

For local services, you can define an optional `waitFor` array in the preset to block process startup until dependent services accept TCP connections on their configured URLs.

Example:

```ts
serviceAiData: {
  enabled: 'local',
  url: 'http://localhost:8002',
  debugPort: '5679',
  waitFor: ['localakv']
}
```

## Env Vars

Environment variables for each service are merged in this order (later wins): generated env vars -> preset `envVars` -> shell `SERVICE_<NAME>_*` overrides.

### Preset `envVars`

You can define `envVars` inside each service preset entry. These env vars are merged into the PM2 process environment for that service.

For `localakv`, `envVars` can also override values in `LOCALAKV_SEED_SECRETS_JSON`.
Overrides are applied on top of AKV-fetched secrets by matching secret names with either:

- exact AKV key (example: `es-password`)
- env-style key normalized to kebab-case (example: `ES_PASSWORD` -> `es-password`)

Example:

```ts
localakv: {
  enabled: 'local',
  url: 'http://localhost:3700',
  envVars: {
    ES_PASSWORD: 'custom_password'
  }
}
```

Example in a custom preset:

```ts
import { definePreset } from '@/src/presets/helpers/definePreset'

const customMyPreset = definePreset({
  whenToUse: 'Custom local workflow',
  description: 'Runs the local services needed for a custom development task.'
}, () => ({
  redis: {
    enabled: 'localDocker',
    url: 'redis://localhost:6379',
    seedEntries: {
      'feature:flag': 'true',
      'demo:user:id': '123'
    }
  },

  // Node service
  serviceUxApiWebapp: {
    enabled: 'local',
    url: 'http://localhost:3000',
    processOptions: {
      // Optional: override service working directory and npm arguments
      cwd: '../../service-ux-api-webapp',
      args: ['run', 'dev']
    },
    envVars: {
      CRON_ENABLED: 'false',
      FEATURE_X_ENABLED: 'true'
    }
  },

  // Python service
  serviceAiGateway: {
    enabled: 'local',
    url: 'http://localhost:8000',
    debugPort: '5678',
    processOptions: {
      // Optional: override service working directory and poetry arguments
      cwd: '../../service-ai-gateway',
      args: ['run', 'python', '-m', 'uvicorn', 'app.main:app', '--reload', '--port', '8000']
    },
    envVars: {
      LOG_LEVEL: 'DEBUG'
    }
  }
}))

export default customMyPreset
```

### Shell overrides

You can inject custom env vars for one specific service directly from your shell when running localstack.

Pattern:

```bash
SERVICE_<SERVICE_NAME_UPPERCASE_WITH_UNDERSCORES>_<ENV_VAR_NAME>=<value>
```

Example:

```bash
SERVICE_UX_API_WEBAPP_CRON_ENABLED=true npm run stack:build:start -- --preset custom-cx --env dev
```

Result for `service-ux-api-webapp` process env:

```bash
CRON_ENABLED=true
```

This override is applied only to the targeted service.

### AI feature flag overrides

Local AI services evaluate flags through `service-ai-feature-flag`, which runs
locally on `http://localhost:8011` in AI-local presets. Without a real
LaunchDarkly key, the service returns each caller's supplied default unless a
flag is listed in `DEFAULT_FLAG_FALLBACKS`.

`default` and `ai` use the kube-backed LaunchDarkly key unless overridden. The
local/offline presets set `LAUNCHDARKLY_SDK_KEY` to an empty value so local AI
flag evaluation stays conservative and uses caller defaults.
`DEFAULT_FLAG_FALLBACKS` applies only on that local fallback path; it does not
override real LaunchDarkly evaluations when a usable SDK key is configured.

Example one-off override:

```bash
SERVICE_AI_FEATURE_FLAG_DEFAULT_FLAG_FALLBACKS='{"release-ai-11224-allow-pipeline-interruption":true}' npm run stack:build:start -- --preset offline --env dev
```

Example in a custom preset:

```ts
serviceAiFeatureFlag: {
  enabled: 'local',
  url: 'http://localhost:8011',
  debugPort: '5686',
  envVars: {
    LAUNCHDARKLY_SDK_KEY: '',
    DEFAULT_FLAG_FALLBACKS:
      '{"release-ai-11224-allow-pipeline-interruption":true}'
  }
}
```

The `service-ux-api-webapp/feature-flags.overrides.json` file is separate; it
only affects the UX API's Node LaunchDarkly client and does not drive Python AI
service flag evaluation.

### `.env` files

When localstack starts services, PM2 injects env vars at process level (`process.env`) from generated values, preset `envVars`, and shell overrides.

Because those keys are already defined in `process.env`, libraries such as `dotenv` do not override them from `.env` files by default. In practice, `.env` values are not taken into account for already-defined keys when services are started by localstack.

For that reason, we recommend letting localstack rename existing `.env` files when starting.

If needed (mainly for debugging), you can still generate service `.env` files explicitly outside the PM2 startup flow:

```bash
npm run stack:write-env-files -- --preset <preset> --env <platform-env>
```

## Commands

### Localstack

```bash
# Show required args and available preset descriptions
npm run stack:build:start

# Build and start variants
npm run stack:build:start -- --preset <preset> --env <env>
npm run stack:build:start -- --preset <preset> --env <env> --customer <customer>
npm run stack:build:start:only -- --preset <preset> --env <env> --only <app1,app2>

# Build/start separately
npm run stack:build
npm run stack:build -- --preset <preset>
npm run stack:build -- --env <platform-env>
npm run stack:build -- --customer <customer>
npm run stack:start

# Runtime controls
npm run stack:status
npm run stack:status -- --only <app1,app2>
npm run stack:stop
npm run stack:stop -- --retain-elastic-state
npm run stack:stop -- --only <app1,app2>
npm run stack:logs
npm run stack:logs -- service-ai-data
npm run stack:monit
npm run stack:restart
npm run stack:restart:one -- <service_name>
```

`stack:start` opens `pm2 logs`; exiting logs does not stop localstack.
Startup prints the available preset table before running build or PM2 steps.

The default stop path removes the local ElasticSearch data volume. To retain
that state through a stop, run `RETAIN_ELASTIC_STATE=1 make stack-stop` or
`npm run stack:stop -- --retain-elastic-state`.

Selected-service stops always retain the local ElasticSearch data volume and
only delete the requested PM2 apps:

```bash
make stack-stop-only SERVICES=ai-feature-flag,ai-executor
npm run stack:stop -- --only ai-feature-flag,ai-executor
```

Selected app names are checked against `dist/ecosystem.config.js` when it
exists. If the stack has not been built yet, the stop warns and still deletes
the requested PM2 apps rather than failing.

Before starting PM2, `stack:start` runs a port preflight check based on `dist/ecosystem.config.js`.
The check is executed after localstack PM2 processes are stopped, so reported conflicts are external processes only.
If conflicts are found, startup is aborted with a list of occupied ports.

### PM2 (optional)

You can access PM2 directly for advanced troubleshooting and process inspection.

Be careful with lifecycle commands (especially restarts): prefer the npm wrappers (`stack:restart` / `stack:restart:one`) so PM2 is executed with the project ecosystem config and `--update-env`.

Example of PM2 commands:

```bash
# PM2 command reference
npx pm2 --help

# List running processes managed by PM2
npx pm2 status

# Show environment variables for a specific process id (example: 8)
npx pm2 env 8

# Follow logs for one process (example: service-ux-api-webapp)
npx pm2 logs service-ux-api-webapp

# Localstack log wrapper also accepts full service names for shortened PM2 apps
npm run stack:logs -- service-ai-data

# Restart one service (recommended wrapper)
npm run stack:restart:one -- service-ux-api-webapp
```

## Debugging

### Client service

`service-ux-client-webapp` is only a Vite server and an Nginx service in production, serving the assets in the browser. To debug the UI, use Chrome/Firefox debugger.

### Node services

All Node services are debuggable by attaching a remote debugger (e.g. "Debug: Attach to Node Process" command on VS Code) when services are started.

| Service | Default debug port |
| --- | --- |
| service-ux-api-webapp | `9239` |
| service-ux-report-generator | `9240` |

Ports cannot be overridden for Node services for now.

### Python services

All Python services start with `debugpy` listening on their configured debug port. You can attach a remote debugger to any service by pressing **F5** in VS Code, which automatically reads the `.vscode/launch` configuration which maps those ports.

Changing port values is discouraged as it may conflict with the existing VS Code configuration and default port mappings.

| Service | Default debug port |
| --- | --- |
| service-ai-gateway | `5678` |
| service-ai-data | `5679` |
| service-ai-connection-manager | `5680` |
| service-ai-workflow | `5681` |
| service-ai-llm | `5682` |

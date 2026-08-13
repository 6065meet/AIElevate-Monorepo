# Localstack (PM2)

Local development stack managed by PM2, a services manager. It starts all services and infrastructure dependencies in one command.

## Prerequisites

- `kubectl` configured with access to the target cluster
- `docker` running (for Redis)
- `python` / `poetry`
- `node` / `npm`
- `az` (Azure CLI)

For `service-ai-connection-manager` to be able to test NextGen SQL connection:

- ODBC Driver 18 for SQL Server (at your OS level)

For Azure CLI, make sure you are logged in and that the following AKS credentials are merged into your kubeconfig contexts:

```bash
az login

az aks get-credentials --resource-group ailevate-staging --name ailevate-staging-platform
az aks get-credentials --resource-group ailevate-staging --name ailevate-staging-elastic

az aks get-credentials --resource-group ailevate-test --name ailevate-test-platform
az aks get-credentials --resource-group ailevate-test --name ailevate-test-elastic

az aks get-credentials --resource-group ailevate-dev --name ailevate-dev-platform
az aks get-credentials --resource-group ailevate-dev --name ailevate-dev-elastic
```

## Install all platform dependencies

To install all Node and Python dependencies for the whole platform monorepo, two convenient `make` commands are available at the root of the project:

```bash
make cx-install
make ai-install
```

An npm alias is available at localstack level as a shortcut:

```bash
npm run stack:install-dependencies
```

## Start localstack

Localstack can target a platform environment (`dev`, `staging`, or `test`) and uses `presets` for different configurations.

Presets are available in the `src/presets` folder. You can create your own preset by naming it `custom-<text>.ts`.

### Quick start (recommended)

```bash
# Install localstack Node dependencies (PM2 mainly)
npm ci

# Build and start in one command (defaults: preset=default, env=dev)
npm run stack:build:start

# Build and start with explicit preset/environment
npm run stack:build:start -- --preset local-es --env staging

# Build and start with a custom preset
npm run stack:build:start -- --preset custom-myownconfig
```

### Alternative two-step flow

```bash
# 1) Build localstack configuration
npm run stack:build

# Build for a specific environment or preset
npm run stack:build -- --env staging
npm run stack:build -- --preset cx

# 2) Start from generated configuration
npm run stack:start
```

### `.env` cleanup (recommended)

Localstack injects runtime env/secrets from presets and Kubernetes. Existing service `.env` files can override or conflict with that configuration.

`stack:build` checks for service `.env` files, prints the discovered files, and asks you to continue (`c`) or rename all found `.env` files to `.env.backup` (`r`).

## Localstack main commands

```bash
# Build and start (recommended)
npm run stack:build:start

# Build and start variants
npm run stack:build:start -- --preset <preset>
npm run stack:build:start -- --env <platform-env>
npm run stack:build:start -- --preset <preset> --env <env>

# Build/start separately
npm run stack:build
npm run stack:build -- --preset <preset>
npm run stack:build -- --env <platform-env>
npm run stack:start

# Runtime controls
npm run stack:status
npm run stack:stop
npm run stack:logs
npm run stack:monit
npm run stack:restart
npm run stack:restart:one -- <service_name>
```

`stack:start` opens `pm2 logs`; exiting logs does not stop localstack.

## Localstack PM2 commands

You can access PM2 directly for advanced troubleshooting and process inspection.

Be careful with lifecycle commands (especially restarts): prefer the npm wrappers (`stack:restart` / `stack:restart:one`) so PM2 is executed with the project ecosystem config and `--update-env`.

Example of pm2 commands:

```bash
# PM2 command reference
npx pm2 --help

# List running processes managed by PM2
npx pm2 status

# Show environment variables for a specific process id (example: 8)
npx pm2 env 8

# Follow logs for one process (example: service-ux-api-webapp)
npx pm2 logs service-ux-api-webapp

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

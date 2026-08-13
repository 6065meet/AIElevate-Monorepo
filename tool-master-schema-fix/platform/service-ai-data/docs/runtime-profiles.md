# Local Dependency Wiring

`service-ai-data` does not own local runtime topology. The platform localstack
tool decides whether dependencies run locally, through port-forwards, or in the
cluster, then injects ordinary environment variables into the service process.

The service owns only in-process dependency construction. `app/core/container.py`
uses Dependency Injector to choose concrete implementations from explicit
dependency mode settings.

## Dependency Modes

The supported service-side mode variables are:

```bash
AKV_MODE=remote|local|stub
CONNECTIONS_MODE=remote|stub
FEATURE_FLAGS_MODE=remote|stub
```

Mode-specific settings are still regular environment variables:

```bash
AKV_VAULT_NAME=<azure-vault-name>
LOCAL_AKV_BASE_URL=http://localhost:3700
CONNECTIONS_SERVICE_URL=http://localhost:8003
LAUNCHDARKLY_SDK_KEY=<sdk-key>
AILEVATE_CUSTOMER_ENVIRONMENT=<environment>
```

The deployed manifest sets all modes to `remote`. Localstack may set a different
mode per dependency. For example, a local run can use LocalAKV for secrets,
the local connection-manager service over HTTP, and stubbed feature flags.

## Redis Safety

Redis stores bootstrap and task-runner coordination state. A local process must
not accidentally share the deployed Redis key namespace.

`app/runtime/redis_runtime.py` refuses to initialize Redis when both of these are
true:

- the process is outside Kubernetes
- `REDIS_KEY_PREFIX` is the shared service prefix, `service-ai-data`

Localstack should inject an isolated prefix:

```bash
REDIS_KEY_PREFIX=service-ai-data:local:${USER}
```

Port-forward workflows should also use an isolated prefix:

```bash
REDIS_KEY_PREFIX=service-ai-data:port-forward:${USER}
```

The guard can be bypassed only with:

```bash
REDIS_ALLOW_SHARED_KEYS=true
```

That should be treated as an intentional break-glass setting.

## Why This Is Not App2

This keeps the useful intent from `app2`: better local development and explicit
stub/local dependency alternatives.

The implementation stays closer to the existing platform service structure:

- no parallel `app2` tree
- no service-specific protocol layer for every dependency
- no service-local profile YAML system
- localstack remains the owner of local process topology
- Dependency Injector handles provider construction and test overrides
- reusable fakes live in the existing shared client libraries

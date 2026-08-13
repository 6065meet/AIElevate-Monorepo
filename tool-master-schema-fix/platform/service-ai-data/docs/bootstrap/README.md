# Bootstrap Architecture

This document describes the bootstrap control plane for `service-ai-data`.

## Goals

- Run bootstrap exactly once per rollout epoch (`AILEVATE_CUSTOMER_BUILD_ID`) cluster-wide.
- Prevent concurrent config changes and bootstrap runs.
- Avoid stale `in_progress` states when pods die.
- Keep endpoint behavior stable while centralizing orchestration.

## Core Components

- `SetupCoordinator`: single orchestration entry point for startup + config/apply.
- `BootstrapController`: lock-confirmed background bootstrap trigger used at startup.
- `StartupManager`: executes data bootstrap and owns bootstrap lease heartbeat.
- `RedisBootstrapLock`: distributed lock with TTL heartbeat renewal.
- `bootstrap_state` helpers: Redis-backed status/readiness keys and stale-state cleanup.

See class docs:

- [`classes/SetupCoordinator.md`](classes/SetupCoordinator.md)
- [`classes/BootstrapController.md`](classes/BootstrapController.md)
- [`classes/StartupManager.md`](classes/StartupManager.md)
- [`classes/RedisBootstrapLock.md`](classes/RedisBootstrapLock.md)
- [`classes/ClusterSetupState.md`](classes/ClusterSetupState.md)
- [`redis-keys.md`](redis-keys.md)

## Startup + Bootstrap Flow

```mermaid
flowchart TD
    A[Service start] --> B[init_redis_runtime]
    B --> C[cleanup_nonexpiring_bootstrap_run_lock]
    C --> D[cleanup_old_startup_keys]
    D --> E[reset_stale_bootstrap_in_progress]
    E --> F[set elastic/bootstrap defaults if unset]
    F --> G[spawn startup coordinator task]

    G --> H{resolve+apply ES config from AKV}
    H -->|none/fail| I[remain setup-gated]
    H -->|success| J[SetupCoordinator.ensure_bootstrap_started_if_needed]

    J --> K{bootstrap ready for epoch?}
    K -->|yes| L[skip]
    K -->|no| M{bootstrap_run lock available?}
    M -->|no| N[another pod is bootstrap leader]
    M -->|yes| O[BootstrapController trigger_lock_confirmed]

    O --> P[StartupManager.run]
    P --> Q[set_status_in_progress]
    Q --> R[start in_progress lease heartbeat]
    R --> S[setup indices + seed + defaults]
    S -->|success| T[set_status_complete + mark_bootstrap_ready]
    S -->|error| U[set_status_error]

    G --> V[await bootstrap.wait_complete]
    V --> W{bootstrap ready?}
    W -->|yes| X[start background task runner]
    W -->|no| I
```

## `/product-setup/config/apply` Flow

```mermaid
flowchart TD
    A[/POST /api/v1/product-setup/config/apply/] --> B[SetupCoordinator.apply_config_and_schedule_bootstrap]
    B --> C[Acquire config_apply lock]
    C --> D[Acquire in-process config lock]
    D --> E[Acquire bootstrap_run lock]
    E --> F[Record prior bootstrap ready state]
    F --> G[mark_bootstrap_not_ready]
    G --> H[ecm.apply_connection]
    H -->|fail| I[restore ready if previously ready]
    I --> J[400]
    H -->|success| K[save_record_to_akv_async]
    K -->|fail| L[500]
    K -->|success| M[build StartupManager]
    M --> N[StartupManager.run]
    N --> O[200 bootstrap_triggered=true]
```

## State Keys (Epoch-Scoped)

- `startup:bootstrap:<build_id>:ready`
- `startup:bootstrap:<build_id>:status`
- `startup:bootstrap:<build_id>:in_progress_lease`
- `startup:elastic:<build_id>:ready`
- `startup:elastic:<build_id>:status`

## Invariants

- Bootstrap readiness is not reused across build epochs.
- `bootstrap_run` lock is the source of truth for active bootstrap ownership.
- Non-expiring `bootstrap_run` lock keys are deleted at startup as a safety cleanup.
- `in_progress_lease` has TTL + heartbeat only while bootstrap status is `in_progress`.
- `complete` has no TTL and persists for the current epoch.

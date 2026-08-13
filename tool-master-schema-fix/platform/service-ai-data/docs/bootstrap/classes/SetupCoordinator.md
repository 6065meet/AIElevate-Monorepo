# SetupCoordinator

Location: `app/managers/setup_coordinator.py`

## Purpose

Centralize setup/bootstrap orchestration across:

- service startup path (`main.py`)
- product setup APIs (`/product-setup/*`)

## Key Methods

- `read_cluster_setup_state()`: returns combined elastic/bootstrap status with last-known fallback when Redis is unavailable.
- `is_bootstrap_actively_running()`: probes `bootstrap_run` lock; falls back to setup state only when probe is inconclusive.
- `ensure_bootstrap_started_if_needed(factory)`: startup decision path; uses `trigger_lock_confirmed`.
- `build_startup_manager()`: centralized StartupManager construction from current ECM client.
- `apply_config_and_schedule_bootstrap(payload)`: lock-first config apply + inline bootstrap under `bootstrap_run` lock.

## Concurrency Guarantees

- `config_apply` distributed lock blocks concurrent config updates across pods.
- in-process lock blocks concurrent apply requests within a pod.
- `bootstrap_run` distributed lock prevents concurrent bootstrap runs cluster-wide.

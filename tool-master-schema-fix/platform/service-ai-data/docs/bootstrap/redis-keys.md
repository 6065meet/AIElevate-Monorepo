# Bootstrap Redis Key Inventory

This document lists Redis keys used by bootstrap/setup flows in `service-ai-data`.

## Key Prefix

All keys are prefixed with the service name:

- `service-ai-data:...`

Startup state keys are rollout-epoch scoped by `AILEVATE_CUSTOMER_BUILD_ID`.

## Bootstrap + Setup Keys

| Key pattern | Purpose | TTL | Removed programmatically? | Why it exists |
|---|---|---:|---|---|
| `service-ai-data:bootstrap_run:_lock` | Distributed mutex for active bootstrap leader | Yes (`BOOTSTRAP_LOCK_TTL_S`, default `180s`; heartbeat every `BOOTSTRAP_LOCK_HEARTBEAT_INTERVAL_S`, default `15s`) | Yes: released on context exit; may expire automatically; non-expiring pathological keys are deleted at startup by `cleanup_nonexpiring_bootstrap_run_lock()` | Prevent concurrent bootstrap execution across pods |
| `service-ai-data:config_apply:_lock` | Distributed mutex for `/config/apply` orchestration | Yes (explicit `120s`; heartbeat `15s`) | Yes: released on context exit or expiration | Prevent concurrent config changes across pods |
| `service-ai-data:startup:bootstrap:<build_id>:ready` | Bootstrap completion marker for rollout epoch | No TTL | Yes: deleted before rebootstrap on config apply (`mark_bootstrap_not_ready()`); stale older epochs removed by `cleanup_old_startup_keys()` | Decide whether bootstrap should run for the current rollout epoch |
| `service-ai-data:startup:bootstrap:<build_id>:status` | Bootstrap status payload (`not_started/in_progress/error/complete`, optional `error`) | No TTL | Overwritten by status helpers; stale older epochs removed by `cleanup_old_startup_keys()` | Cluster-visible status and failure reporting |
| `service-ai-data:startup:bootstrap:<build_id>:in_progress_lease` | Lease proving `in_progress` is fresh | Yes (same TTL basis as bootstrap lock) | Yes: deleted when status moves to `error`, `complete`, or `not_started`; stale epochs removed by cleanup; otherwise expires | Prevent stale `in_progress` after crashes or ownership loss |
| `service-ai-data:startup:elastic:<build_id>:ready` | Cluster ES-ready marker for rollout epoch | No TTL | Not normally cleared in active epoch; stale older epochs removed by `cleanup_old_startup_keys()` | Gate non-setup APIs until cluster connection is established |
| `service-ai-data:startup:elastic:<build_id>:status` | Elastic connection status payload (`not_started/in_progress/error/complete`, optional `error`) | No TTL | Overwritten by elastic status helpers; stale older epochs removed by cleanup | Surface setup state and connection failures |

## AKV Cache Keys (Bootstrap-Adjacent)

| Key pattern | Purpose | TTL | Removed programmatically? | Why it exists |
|---|---|---:|---|---|
| `service-ai-data:akv_secret:...` | Redis cache for AKV secret lookups used by setup/config paths | Yes (`AKV_REDIS_CACHE_TTL_S` and `AKV_REDIS_NOT_FOUND_TTL_S`) | Expires automatically; invalidated on relevant secret writes/deletes | Reduce AKV latency and load |

## Important Semantics

- Lock keys (`*_lock`) represent active ownership only, not completion.
- Completion for a rollout epoch is represented by `startup:bootstrap:<build_id>:ready`.
- Old rollout-epoch startup keys are cleaned during startup.
- Stale `in_progress` bootstrap status is reset if lock probe shows no active owner.

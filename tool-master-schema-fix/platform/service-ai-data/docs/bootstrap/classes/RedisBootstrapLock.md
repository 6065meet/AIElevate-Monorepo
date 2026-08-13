# RedisBootstrapLock

Location: `app/core/locks.py`

## Purpose

Distributed lock abstraction with token-safe TTL renewal.

## Behavior

- Acquire lock with TTL and optional wait window.
- Maintain heartbeat with Lua token check + `EXPIRE` renewal.
- Cancel owner task on lost ownership.
- Raise `BootstrapLockOwnershipLost` when ownership loss is detected at exit.
- Normalize invalid config values at construction time:
  - `ttl_s >= 1`
  - `heartbeat_interval_s >= 1`
  - `wait_s >= 0`

## Why It Matters

- Prevents duplicate bootstrap leaders.
- Guarantees lock eventual release on pod death.
- Avoids stale lock ownership via token-verified renewal.

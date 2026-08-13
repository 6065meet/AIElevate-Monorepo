# library-ai-redis-client

Internal async Redis library for Python services that need predictable, production-safe primitives for:
- async Redis client lifecycle
- key naming
- serialization
- caching
- best-effort distributed locking

This package is intentionally small. It does not replace `redis-py`; it standardizes the Redis patterns that often drift across services.

## Why This Library Exists

In multi-service environments, Redis usage often becomes inconsistent:
- different timeout defaults per service
- ad-hoc key naming conventions
- mixed string/bytes behavior
- cache writes without TTL
- lock implementations with unsafe release behavior

This library provides one async pattern for these concerns.

## Design Goals

1. Centralized async Redis connection settings.
2. Predictable key naming with namespace/version structure.
3. Explicit serialization boundaries (bytes vs JSON).
4. Async cache primitives with TTL and optional stampede protection.
5. Async lock primitives with token-safe release semantics.
6. Observability-ready hooks without hard metrics/tracing dependencies.

## Non-goals

- Not an ORM for Redis.
- Not a wrapper around every Redis command.
- Does not hide the raw async client.

## Redis Concepts (Quick Context)

### 1) TTL (time-to-live)

`SET key value EX 300` means key expires in 300 seconds. TTL prevents stale data from persisting forever and controls memory growth.

### 2) Connection pooling

Reusing pooled connections avoids repeated TCP setup costs and improves throughput.

### 3) Cache stampede

When a hot key expires, many workers may recompute simultaneously. Stampede protection uses a short lock and wait loop so one worker computes while others wait briefly.

### 4) Distributed lock caveat

Redis locks are best-effort coordination for concurrency limiting, not consensus-grade correctness.

## Package Structure

```text
library_ai_redis_client/
  __init__.py
  core/
    __init__.py
    config.py
  client.py
  keys.py
  codec.py
  cache.py
  lock.py
  lease.py
  queue.py
  state.py
  models/
    cache.py
    keys.py
    lock.py
    queue.py
```

## Async API Overview

### `client.py`

- `RedisManager`
- Uses `redis.asyncio`
- Exposes raw async client via `manager.client`

Primary methods:
- `await manager.ping()`
- `await manager.close()`

### `cache.py`

- `Cache`
- `CacheSettings`
- `CacheEvent`

Primary methods are async:
- `await cache.get_bytes(...)`
- `await cache.set_bytes(...)`
- `await cache.delete(...)`
- `await cache.get_json(...)`
- `await cache.set_json(...)`
- `await cache.mget_json(...)`
- `await cache.get_or_set_json(...)`

### `keys.py`

- `KeyBuilder`
- `KeyNamespace`

Primary responsibilities:
- normalize key segments
- enforce stable key formats
- provide namespace/version helpers

### `codec.py`

- `Codec` protocol
- `BytesCodec`
- `JsonCodec`
- `CodecError`

Primary responsibilities:
- define explicit serialization boundaries
- keep Redis payload handling consistent across services
- make encoding/decoding failures explicit

### `lock.py`

- `LockManager`
- `LockSettings`
- `LockHandle`

Lock operations are async:
- `handle = await locks.acquire(...)`
- `await handle.release()`
- `async with handle:` supported

### `lease.py`

- `LeaseManager`

Primary methods are async:
- `await leases.acquire(...)`
- `await leases.renew(...)`
- `await leases.release(...)`

This is intended for short-lived ownership semantics where one process needs to
prove it still owns a running unit of work.

### `queue.py`

- `PendingQueueManager`
- `QueueMembershipManager`

Primary methods are async:
- `await queues.push(...)`
- `await queues.peek(...)`
- `await queues.remove(...)`
- `await memberships.mark_enqueued_if_idle(...)`
- `await memberships.mark_running_if_queued(...)`
- `await memberships.mark_idle_if_running(...)`
- `await memberships.clear_membership_if_matches(...)`
- `await memberships.get_membership(...)`
- `await memberships.list_active_ids(...)`

These helpers exist so services do not re-implement ad hoc Redis list and
membership state machines with inconsistent race handling.

### `state.py`

- `StateStore`

Primary methods are async:
- `await state.get_json(...)`
- `await state.set_json(...)`
- `await state.delete(...)`

`StateStore` is a small typed-state convenience wrapper for service-owned JSON
documents with optional TTL.

## Queue / Lease Usage Pattern

The queue and lease primitives are designed to be composed rather than hidden
behind a large framework. A typical service flow is:

1. `QueueMembershipManager.mark_enqueued_if_idle(...)`
2. `PendingQueueManager.push(...)`
3. worker peeks the queue
4. `LeaseManager.acquire(...)`
5. `QueueMembershipManager.mark_running_if_queued(...)`
6. worker removes the claimed queue item
7. worker renews the lease while active
8. worker releases the lease and marks the item idle on completion

This is the pattern used by `service-ai-executor` queue-service mode so queue
admission, running ownership, and state retention all share the same Redis
primitives.

## Configuration

All connection behavior comes from `core.config.Settings`:

```bash
REDIS_URL=redis://localhost:6379/0
REDIS_MODE=standalone
REDIS_DB=0
REDIS_USERNAME=
REDIS_PASSWORD=
REDIS_SOCKET_TIMEOUT_S=0.5
REDIS_CONNECT_TIMEOUT_S=0.5
REDIS_HEALTH_CHECK_INTERVAL_S=30
REDIS_MAX_CONNECTIONS=200
REDIS_DECODE_RESPONSES=false
REDIS_SSL=false
REDIS_SSL_CERT_REQS=
REDIS_CLUSTER_NODES=
REDIS_CLUSTER_READ_FROM_REPLICAS=false
REDIS_KEY_PREFIX=claims
APP_NAME=claims
ENV_NAME=dev
```

`APP_NAME` and `ENV_NAME` are plain settings fields; this library does not
automatically inject environment names into keys.

## Usage Examples

### 1) Basic startup and shutdown

```python
import asyncio

from library_ai_redis_client.client import RedisManager


async def main() -> None:
    manager = RedisManager()
    await manager.ping()

    # ... app work ...

    await manager.close()


asyncio.run(main())
```

### 1.1) Why manager/client should be long-lived

`RedisManager` (and the underlying async Redis client) should usually be created
once per process and reused.

Why:
- Creating clients repeatedly is expensive (connection setup, pool warm-up).
- Reuse enables effective connection pooling and lower latency.
- Per-call construction increases resource churn and can create avoidable load.
- A single lifecycle owner gives you one clear shutdown point (`await close()`).

Anti-pattern:
- creating `RedisManager()` inside request handlers, task functions, or utility methods on every call.

Recommended pattern in a service:
- initialize one manager during app startup
- build shared `Cache`, `LockManager`, and optionally `KeyBuilder` from it
- inject/reuse these shared objects in handlers/jobs/components
- close manager once during graceful shutdown

Example service wiring:

```python
from library_ai_redis_client.cache import Cache
from library_ai_redis_client.client import RedisManager
from library_ai_redis_client.keys import KeyBuilder
from library_ai_redis_client.lock import LockManager

redis_manager: RedisManager | None = None
cache: Cache | None = None
locks: LockManager | None = None
keys: KeyBuilder | None = None


async def on_startup() -> None:
    global redis_manager, cache, locks, keys
    redis_manager = RedisManager()
    await redis_manager.ping()
    cache = Cache(redis_manager)
    locks = LockManager(redis_manager)
    keys = KeyBuilder(prefix='claims')


async def on_shutdown() -> None:
    if redis_manager is not None:
        await redis_manager.close()
```

### 2) Explicit settings override

```python
from library_ai_redis_client.client import RedisManager
from library_ai_redis_client.core.config import Settings

manager = RedisManager(
    Settings(
        REDIS_URL='redis://localhost:6379/1',
        REDIS_SOCKET_TIMEOUT_S=1.0,
    )
)
```

### 3) Key naming

```python
from library_ai_redis_client.keys import KeyBuilder

keys = KeyBuilder(prefix='claims')
k = keys.ns('user_profile', version=2).key('user-123')
# claims:user_profile:v2:user-123
```

### 4) Async JSON cache usage

```python
from library_ai_redis_client.cache import Cache
from library_ai_redis_client.keys import KeyBuilder

cache = Cache(manager)
keys = KeyBuilder(prefix='claims')
profile_key = keys.ns('profile', version=1).key('42')

await cache.set_json(profile_key, {'name': 'Ada'}, ttl_s=300)
profile = await cache.get_json(profile_key)
```

### 5) Async get-or-set with stampede protection

```python
from library_ai_redis_client.keys import KeyBuilder

keys = KeyBuilder(prefix='claims')

async def load_profile() -> dict[str, str]:
    return {'name': 'Ada'}

profile = await cache.get_or_set_json(
    key=keys.ns('profile', version=1).key('42'),
    ttl_s=300,
    loader=load_profile,
)
```

### 5.1) Why stampede protection matters

Use `get_or_set_json` for expensive or high-traffic cache keys where recomputation
is costly (database joins, remote API calls, large transforms).

Without protection:
- key expires
- many concurrent requests miss at once
- all of them recompute
- backend load spikes and latency degrades

With `get_or_set_json`:
- first request acquires a short lock and computes
- other requests wait briefly for cache refill
- most requests avoid duplicate recomputation

Where it should be used:
- read-heavy endpoints with expensive cache loaders
- fan-out workflows that frequently request the same computed payload
- cache keys known to be \"hot\" during traffic bursts

Where it is less important:
- cheap computations
- low-traffic keys
- write-heavy paths where stale reads are less of a concern

### 6) Async lock usage

```python
from library_ai_redis_client.keys import KeyBuilder
from library_ai_redis_client.lock import LockManager

locks = LockManager(manager)
keys = KeyBuilder(prefix='claims')
lock_key = keys.ns('job', version=1).key('sync-123')

handle = await locks.acquire(lock_key, ttl_s=20)
if handle is not None:
    async with handle:
        # do idempotent async work
        ...
```

## Lua with Redis: When, Why, and How

Lua scripts are appropriate when correctness depends on multiple Redis actions
happening atomically on the server.

### Why use Lua

Use Lua when you need "check + mutate" semantics in one operation.

Common lock examples:
- release lock only if the ownership token matches
- extend lock TTL only if the ownership token matches

Without Lua, client-side implementations usually require multiple round-trips
(`GET`, then `DEL`/`EXPIRE`) or optimistic transactions (`WATCH`/`MULTI`).
Those patterns can work, but are more complex and can retry under contention.

### When to use Lua

Use Lua for:
- lock release/renew ownership checks
- compare-and-set style updates that must be atomic
- high-contention sections where retry loops are undesirable

Do not use Lua for:
- simple single-command writes/reads (`SET EX`, `GET`, `DEL`)
- workflows where eventual consistency is acceptable and complexity is not worth it

### Where to keep Lua scripts

- Keep scripts small, focused, and close to the feature that uses them.
- Add comments above the script covering:
  - invariant being protected
  - key/arg contract
  - return contract
- Prefer one script per critical invariant (release, renew, CAS), not one giant script.

### How to implement safely

1. Use token ownership for locks.
2. Pass key(s) through `KEYS` and values through `ARGV`.
3. Return explicit values (`1` success, `0` not-owned/no-op).
4. Treat non-success return as normal control flow, not always an exception.
5. Keep lock-protected work idempotent anyway.

Example: renew lock TTL only if token matches:

```python
RENEW_LOCK_SCRIPT = """
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('EXPIRE', KEYS[1], ARGV[2])
else
  return 0
end
"""

renewed = await manager.client.eval(
    RENEW_LOCK_SCRIPT,
    1,        # number of keys
    lock_key, # KEYS[1]
    token,    # ARGV[1]
    ttl_s,    # ARGV[2]
)
if not renewed:
    # lock lost or token mismatch
    ...
```

### Operational notes

- Lua scripts execute atomically per Redis instance.
- Keep scripts fast; long scripts block Redis event loop.
- Validate assumptions under failover/cluster topology for your deployment.
- Continue to set TTLs so stale locks eventually clear if owners crash.

## Practical Examples

### 7) Competing status updates across services (keep most recent)

When multiple workers/services may set a status, use a lock and compare
timestamps so only the newest update wins.

```python
from library_ai_redis_client.cache import Cache
from library_ai_redis_client.keys import KeyBuilder
from library_ai_redis_client.lock import LockManager

cache = Cache(manager)
locks = LockManager(manager)
keys = KeyBuilder(prefix='claims')


async def update_status(job_id: str, status: str, updated_at_ms: int) -> None:
    status_key = keys.ns('job_status', version=1).key(job_id)
    lock = await locks.acquire(status_key, ttl_s=5, blocking=True, wait_s=1.0)
    if lock is None:
        return

    async with lock:
        current = await cache.get_json(status_key)
        current_ts = int(current['updated_at_ms']) if current else -1
        if updated_at_ms >= current_ts:
            await cache.set_json(
                status_key,
                {'status': status, 'updated_at_ms': updated_at_ms},
                ttl_s=86400,
            )
```

### 8) Check a key to decide if a task should run

Use a lightweight \"claim\" key with `NX` so only one worker executes the task.

```python
from library_ai_redis_client.keys import KeyBuilder

keys = KeyBuilder(prefix='claims')


async def should_run_task(task_name: str) -> bool:
    claim_key = keys.ns('task_claim', version=1).key(task_name)
    claimed = await manager.client.set(claim_key, b'1', nx=True, ex=300)
    return bool(claimed)


if await should_run_task('daily-summary'):
    # run task once for this window
    ...
```

### 9) Multi-pod, multi-service run-once startup coordination

Use a shared lock during startup so one pod performs the one-time setup.

```python
from library_ai_redis_client.keys import KeyBuilder
from library_ai_redis_client.lock import LockManager

locks = LockManager(manager)
keys = KeyBuilder(prefix='claims')


async def run_startup_config_once() -> None:
    lock = await locks.acquire(
        keys.ns('startup_config', version=1).key('global'),
        ttl_s=60,
        blocking=False,
    )
    if lock is None:
        return

    async with lock:
        # execute migration/bootstrap/config sync
        ...
```

### 10) Idempotent event processing guard (dedupe)

Skip duplicate event handling by storing a processed marker key.

```python
from library_ai_redis_client.keys import KeyBuilder

keys = KeyBuilder(prefix='claims')


async def should_process_event(event_id: str) -> bool:
    dedupe_key = keys.ns('event_seen', version=1).key(event_id)
    first_seen = await manager.client.set(dedupe_key, b'1', nx=True, ex=86400)
    return bool(first_seen)


if await should_process_event(event_id):
    # process event only once
    ...
```

### 11) Cache expensive reference data with async loader

Use `get_or_set_json` for shared read-heavy data to reduce backend pressure.

```python
from library_ai_redis_client.cache import Cache
from library_ai_redis_client.keys import KeyBuilder

cache = Cache(manager)
keys = KeyBuilder(prefix='claims')


async def load_reference_data() -> dict[str, object]:
    # expensive DB/API call
    return {'version': 3, 'items': [...]}


reference_data = await cache.get_or_set_json(
    key=keys.ns('reference_data', version=1).key('all'),
    ttl_s=900,
    loader=load_reference_data,
)
```

## Keys: Why and Where

The key helpers in `keys.py` exist to avoid ad-hoc string building and to keep
key naming consistent across teams and services.

Why use them:
- prevent malformed keys (extra separators, empty segments)
- keep namespace and version patterns uniform
- make future key migrations easier

Where to use them:
- anywhere you create Redis keys in app code
- cache keys, lock keys, and lookup/index keys

Example:

```python
from library_ai_redis_client.keys import KeyBuilder

keys = KeyBuilder(prefix='claims')
profile_key = keys.ns('profile', version=2).key('user-42')
job_lock_key = keys.ns('jobs', version=1).key('sync-123')

# claims:profile:v2:user-42
# claims:jobs:v1:sync-123
```

Tip:
- increment key version when payload shape/semantics change to avoid decoding old data with new expectations.

## Codecs: Why and Where

The codec layer in `codec.py` makes serialization explicit. Redis stores bytes;
codecs define how Python values become bytes and back.

Why use codecs:
- avoid implicit/accidental encoding behavior
- centralize JSON serialization expectations
- handle decode/encode failures consistently

Where to use them:
- `Cache` JSON methods (`set_json`, `get_json`, `mget_json`) use the configured codec
- raw bytes paths (`set_bytes`, `get_bytes`) use `BytesCodec`

Default behavior:
- `Cache(...)` uses `JsonCodec` unless you pass another codec

Example with default JSON codec:

```python
from library_ai_redis_client.keys import KeyBuilder

cache = Cache(manager)
keys = KeyBuilder(prefix='claims')
profile_key = keys.ns('profile', version=1).key('42')

await cache.set_json(profile_key, {'name': 'Ada'}, ttl_s=300)
profile = await cache.get_json(profile_key)
```

Example with custom codec object:

```python
from library_ai_redis_client.codec import JsonCodec
from library_ai_redis_client.keys import KeyBuilder

cache = Cache(manager, codec=JsonCodec())
keys = KeyBuilder(prefix='claims')
settings_key = keys.ns('settings', version=1).key('42')

await cache.set_json(settings_key, {'theme': 'light'}, ttl_s=600)
```

## Failure Modes: Fail-open vs Fail-closed

`CacheSettings` and `LockSettings` let you choose whether Redis failures should
degrade gracefully or raise immediately.

### Fail-open

Use fail-open when availability is more important than strict enforcement.

- Cache reads: return cache miss (`None`) on Redis errors.
- Cache writes: return `False` on Redis errors (and codec errors for `set_json`).
- Lock acquire: return `None` on Redis errors.
- Lock release: return `False` on Redis errors.

### Fail-closed

Use fail-closed when Redis behavior is part of correctness.

- Cache reads/writes: raise Redis-related errors instead of masking.
- Lock operations: raise `RedisLockError` on Redis failures.

Example:

```python
from library_ai_redis_client.cache import Cache, CacheSettings
from library_ai_redis_client.lock import LockManager, LockSettings

cache = Cache(
    manager,
    settings=CacheSettings(
        fail_open_reads=False,
        fail_open_writes=False,
    ),
)

locks = LockManager(
    manager,
    settings=LockSettings(
        fail_open=False,
    ),
)
```

## DOs and DON'Ts

### DO

- Do create one `RedisManager` per process.
- Do `await manager.close()` during shutdown.
- Do use `KeyBuilder` for key consistency.
- Do set TTLs on cache writes.
- Do keep lock-protected work idempotent.
- Do use fail-open for non-critical cache paths.

### DON'T

- Don't create a new Redis manager per request.
- Don't store raw PII in key segments.
- Don't disable TTL by default for cache entries.
- Don't use Redis locks as sole correctness for critical transactions.
- Don't forget to `await` cache/lock operations.

## Public API

```python
from library_ai_redis_client import (
    RedisManager,
    RedisSettings,
    settings,
    KeyBuilder,
    JsonCodec,
    BytesCodec,
    Cache,
    CacheSettings,
    LockManager,
    LockSettings,
)
```

## Testing Notes

Tests for cache/lock behavior are async and use `pytest-asyncio` markers.

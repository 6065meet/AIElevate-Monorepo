# Reindex Process Trigger Mechanism

## Overview
The reindex process is **NOT continuous or request-driven**. It is **initialization-based** and only executes during specific bootstrap phases of the application lifecycle.

## Complete Trigger Chain

### 1. **Primary Trigger: Application Startup (Lifespan)**
**Location**: [app/main.py](app/main.py#L116-L141)

When the FastAPI application starts, the `lifespan` context manager is invoked:

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for the FastAPI application."""
    async def coordinator():
        have_conn = await _resolve_and_apply_connection()
        if have_conn:
            set_status_not_started_if_unset()
            # ... bootstrap execution
            await _bootstrap_once_if_needed()
```

### 2. **Bootstrap Guard: `_bootstrap_once_if_needed()`**
**Location**: [app/main.py](app/main.py#L94-L121)

```python
async def _bootstrap_once_if_needed():
    """Bootstrap the service if needed."""
    if is_bootstrap_ready():  # ← Check if bootstrap already completed
        return
    
    async with AsyncFileLock(BOOTSTRAP_LOCK_PATH):
        if is_bootstrap_ready():
            return
        
        # Proceed to run bootstrap
        set_status_in_progress()
        logger.info("Running StartupManager bootstrap...")
        try:
            await bootstrap.run(_startup_manager_factory)
            await bootstrap.wait_complete()
        except Exception as e:
            # Handle error
            raise
        else:
            set_status_complete()
            mark_bootstrap_ready()
            logger.info("Bootstrap finished; service marked ready.")
```

**Key Point**: Uses a file lock to ensure only one bootstrap runs across all service instances

### 3. **Bootstrap Controller: Idempotent Execution**
**Location**: [app/runtime/bootstrap.py](app/runtime/bootstrap.py#L43-L84)

```python
async def run(self, factory: Callable[[], "StartupManager"]) -> None:
    """Start a bootstrap run if none is running."""
    async with self._lock:
        if self._running:
            logger.info("Bootstrap already running; ignoring run() request")
            return
        
        self._running = True
        self._complete.clear()
        
        async def _do() -> None:
            try:
                sm = factory()
                logger.debug("BootstrapController: invoking StartupManager.run()")
                await sm.run()  # ← CALLS StartupManager.run()
            except Exception as exc:
                logger.error(f"Bootstrap failed: {exc}", exc_info=True)
            else:
                self._complete.set()
                logger.info("Bootstrap completed successfully")
            finally:
                self._running = False
```

**Key Point**: Only one run can be active at a time (mutex lock)

### 4. **StartupManager: Index Setup & Reindex Invocation**
**Location**: [app/managers/startup_manager.py](app/managers/startup_manager.py#L36-L52)

```python
async def run(self) -> None:
    """Run the startup tasks."""
    set_status_in_progress()
    self.logger.debug("Starting bootstrap (data)")
    try:
        await self._setup_indices()  # ← REINDEX HAPPENS HERE
        await self._seed_data()
        await self._apply_defaults_to_all_indices()
    except Exception as e:
        msg = f"{type(e).__name__}: {e}"
        set_status_error(msg)
        self.logger.error(f"Bootstrap failed: {msg}", exc_info=True)
        raise
```

### 5. **ReindexManager: Legacy Field Detection & Removal**
**Location**: [app/managers/startup_manager.py](app/managers/startup_manager.py#L102-L112)

Within `_setup_indices()`:

```python
# STEP 1: Run ReindexManager (will only act if mappings changed)
try:
    self.logger.info(f"Checking {index} for new mappings")
    reindexer = ReindexManager(
        self.data_manager.elastic_service,
        index,
        self.mappings_dir,
        self.data_manager,
        environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
    )
    await reindexer.run()  # ← REINDEX ONLY IF MAPPINGS DIFFER
```

**Key Point**: ReindexManager.run() uses idempotency - only reindexes if current ES mapping differs from target schema

## Secondary Trigger: Manual Bootstrap via API

**Endpoint**: `POST /api/v1/elastic/apply-config`
**Location**: [app/api/v1/endpoints/elastic.py](app/api/v1/endpoints/elastic.py#L150-L169)

```python
# When configuration is applied via API:
async with AsyncFileLock(BOOTSTRAP_LOCK_PATH):
    mark_bootstrap_not_ready()  # ← RESET bootstrap flag
    resources_root = get_resource_root_dir()
    await bootstrap.run(
        lambda: StartupManager(ElasticService(ecm.client), resources_root)
    )
    logger.info("Bootstrap completed after config apply.")
```

This endpoint manually triggers bootstrap when configuration changes are applied.

## Flow Diagram

```
Application Startup
    ↓
lifespan context manager (@asynccontextmanager)
    ↓
_bootstrap_once_if_needed() [checks is_bootstrap_ready()]
    ↓ (if not ready)
AsyncFileLock(BOOTSTRAP_LOCK_PATH) [cluster-wide lock]
    ↓
BootstrapController.run() [idempotency check]
    ↓
StartupManager.run()
    ├─ _setup_indices() [REINDEX TRIGGERS HERE]
    │  ├─ Scans app/resources/mappings/{dynamic,static}/*.json
    │  ├─ For each mapping file:
    │  │  ├─ Loads target schema from library-schemas-common
    │  │  ├─ Compares current ES mapping vs target
    │  │  └─ If different → ReindexManager.run()
    │  │     ├─ Detects legacy fields (in current but not in target)
    │  │     ├─ Builds Painless removal script
    │  │     ├─ Creates new versioned index with new mapping
    │  │     ├─ Reindexes documents (removing legacy fields)
    │  │     ├─ Updates alias to point to new index
    │  │     └─ Deletes old index
    │  │
    │  └─ Logs: "Reindexing completed successfully for {index}"
    │
    ├─ _seed_data() [initializes seed data if needed]
    └─ _apply_defaults_to_all_indices()
    ↓
mark_bootstrap_ready() [mark complete for cluster]
    ↓
Service is now ready to handle requests
```

## When Reindex Actually Executes

The reindex for the `organizations` index will execute when:

1. **Application is started/restarted** (most common)
   - Lifespan context manager runs bootstrap on startup
   - Check: Look for logs: "Checking organizations for new mappings"
   - If mapping differs: "Reindexing completed successfully for organizations"

2. **Configuration is applied via API** (manual trigger)
   - POST to `/api/v1/elastic/apply-config` endpoint
   - Resets bootstrap flag and re-runs entire initialization

3. **File lock becomes available** (cluster-wide mutex)
   - If lock is held by another instance, waits its turn
   - Ensures only one bootstrap runs at a time across all instances

## Why No Reindex Logs Were Visible

If you tested the running application without restarting it:
- ✗ Bootstrap was already complete (flag set: `is_bootstrap_ready() = True`)
- ✗ Early exit at first guard: `if is_bootstrap_ready(): return`
- ✗ No reindex logs generated

**Solution**: Restart the service to trigger lifespan bootstrap and reindex

## Expected Behavior After Service Restart

When service restarts, you should see logs like:

```
2025-02-12 XX:XX:XX.XXX INFO Running StartupManager bootstrap...
2025-02-12 XX:XX:XX.XXX DEBUG Starting bootstrap (data)
2025-02-12 XX:XX:XX.XXX INFO Checking organizations for new mappings
2025-02-12 XX:XX:XX.XXX DEBUG Loading target mapping for organizations
2025-02-12 XX:XX:XX.XXX INFO Legacy fields detected for removal: ['frequency_start_time']
2025-02-12 XX:XX:XX.XXX INFO Building Painless script for legacy field removal
2025-02-12 XX:XX:XX.XXX INFO Creating temporary index for reindexing...
2025-02-12 XX:XX:XX.XXX INFO Reindexing with script to remove legacy fields...
2025-02-12 XX:XX:XX.XXX INFO Reindexed 1234 documents successfully
2025-02-12 XX:XX:XX.XXX INFO Pointing alias to new index...
2025-02-12 XX:XX:XX.XXX INFO Deleting old index...
2025-02-12 XX:XX:XX.XXX INFO Reindexing completed successfully for organizations
2025-02-12 XX:XX:XX.XXX INFO Bootstrap finished; service marked ready.
```

After this, querying the organizations index should show documents **without** the `frequency_start_time` field.

## Key Implementation Details

### Legacy Field Detection
**File**: [app/managers/reindex_manager.py](app/managers/reindex_manager.py#L214-L238)

```python
def _get_legacy_fields(
    self, current: dict, target: dict
) -> list[str]:
    """
    Detect fields that exist in current but not in target.
    
    These are legacy fields that should be removed during reindex.
    """
    current_props = current.get("properties", {})
    target_props = target.get("properties", {})
    
    return [
        field for field in current_props
        if field not in target_props
    ]
```

### Schema Loading Hierarchy
**File**: [app/managers/reindex_manager.py](app/managers/reindex_manager.py#L240-L270)

1. **Primary source**: `library-schemas-common/{index_name}/{index_name}.json`
2. **Fallback source**: `app/resources/mappings/{dynamic,static}/{index_name}.json`
3. **Purpose**: Authoritative definition of which fields should exist

For `organizations` index:
```
/library-schemas-common/organizations/organization.json
```

Schema does NOT include `frequency_start_time` field, making it a legacy field candidate for removal.

## Testing Reindex Locally

To verify reindex works in dev environment:

```bash
# 1. Stop service-ai-data (if running)
# 2. Optionally reset bootstrap flag (if needed)
# 3. Restart service-ai-data
# 4. Monitor logs for reindex output
# 5. Query organizations index to confirm frequency_start_time removed

curl http://elasticsearch.ailevate.dev.local:9200/organizations/_doc/<doc_id>
# Should NOT contain "frequency_start_time" field
```

## Configuration References

- **Bootstrap lock**: `/tmp/ailevate_data_bootstrap.lock`
- **Bootstrap status flag**: Environment-dependent file tracking
- **Mappings directory**: `app/resources/mappings/{dynamic,static}/`
- **Schema directory**: `../../../library-schemas-common/`
- **Environment variable**: `AILEVATE_CUSTOMER_ENVIRONMENT`

## Summary

| Aspect | Details |
|--------|---------|
| **Primary Trigger** | Application startup (lifespan context) |
| **When It Runs** | First request after app starts, or on manual API trigger |
| **Frequency** | Once per application boot (guarded by `is_bootstrap_ready()`) |
| **Idempotency** | Only reindexes if mapping differs from schema |
| **Concurrency** | Cluster-wide file lock ensures single execution |
| **Legacy Field Removal** | Automatic if target schema lacks the field |
| **Log Search Pattern** | `"Checking organizations for new mappings"` or `"Reindexing completed successfully"` |

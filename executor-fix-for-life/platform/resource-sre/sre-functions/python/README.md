# CD Coordination System

A multi-service deployment coordination system that waits for all affected services to deploy before triggering end-to-end tests.

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [How It Works](#how-it-works)
- [Database Schema](#database-schema)
- [API Endpoints](#api-endpoints)
- [Internal Functions](#internal-functions)
- [Configuration](#configuration)
- [Pipeline Integration](#pipeline-integration)
- [Troubleshooting](#troubleshooting)

---

## Architecture Overview

```
GitHub Action (PR merge)
    │
    └─► POST /cd-coordinator         ← creates session + starts orchestrator

Azure Pipelines (per service, at START)
    └─► POST /ci-started             ← registers service when pipeline starts

Azure Pipelines (per service, at END)
    └─► POST /deployment-complete    ← marks service as deployed/failed

Orchestrator (internal, not HTTP-exposed)
    ├─► 5 min registration window    ← waits for services to register
    ├─► activity: check-status       ← reads deployment counts
    ├─► activity: update-status      ← writes session status
    ├─► activity: check-idempotency  ← prevents double E2E trigger
    ├─► activity: trigger-e2e        ← fires E2E pipeline via Logic App
    └─► activity: notify             ← sends Slack notification via Logic App
```

---

## How It Works

### The Flow

**1. PR Merges to Main**
- GitHub Action detects merge
- Calls `/cd-coordinator` with commit hash and PR number
- Session created with status `waiting_for_registration`
- Orchestrator starts in background

**2. Registration Window (5 minutes)**
- Each affected service's CI pipeline triggers independently (based on ADO path filters)
- Each pipeline calls `/ci-started` at the start
- Service rows created in database with status `registered`
- Orchestrator sleeps for 5 minutes to allow all pipelines to register

**3. Polling Phase (up to 20 minutes)**
- After 5 minutes, orchestrator checks how many services registered
- If zero services → fails with "no services found"
- If services registered → updates status to `polling`
- Polls every 60 seconds waiting for all services to reach `deployed` or `failed`

**4. Deployment Completion**
- Each pipeline calls `/deployment-complete` at the end (success or failure)
- Status updated from `registered` → `deployed` or `failed`

**5. E2E Trigger**
- When all services are `deployed` → orchestrator triggers E2E tests via Logic App
- If any service `failed` → orchestrator notifies failure, skips E2E
- If 20 min timeout reached → orchestrator notifies timeout, skips E2E

---

## Database Schema

**PostgreSQL** – `ailevate_platform_sre` on `sre-database.postgres.database.azure.com`

### `cd_coordination_sessions`

Tracks the overall state of a commit's deployment coordination.

| Column | Type | Description |
|--------|------|-------------|
| `commit_hash` | `VARCHAR(40)` | **Primary Key** - Git commit SHA |
| `pr_number` | `INTEGER` | GitHub Pull Request number |
| `status` | `VARCHAR(20)` | Current session status (see state machine below) |
| `e2e_triggered` | `BOOLEAN` | Set to `TRUE` when E2E fires |
| `e2e_pipeline_id` | `VARCHAR(50)` | Azure DevOps build ID for E2E run |
| `created_at` | `TIMESTAMP` | Auto-set on insert |
| `timeout_at` | `TIMESTAMP` | 20 minutes from creation |
| `completed_at` | `TIMESTAMP` | Set when orchestrator finishes |

**Status constraint:** `waiting_for_registration`, `polling`, `completed`, `failed`, `timeout`

### `cd_commit_history`

One row per service per commit – tracks individual deployment progress.

| Column | Type | Description |
|--------|------|-------------|
| `id` | `SERIAL` | **Primary Key** (auto-increment) |
| `commit_hash` | `VARCHAR(40)` | Foreign key to sessions |
| `service_name` | `VARCHAR(100)` | Service name (e.g., `service-api`) |
| `status` | `VARCHAR(20)` | `registered` → `deployed` / `failed` |
| `build_id` | `VARCHAR(50)` | Azure DevOps pipeline build ID |
| `pr_number` | `INTEGER` | GitHub PR number |
| `created_at` | `TIMESTAMP` | Auto-set on insert |
| `updated_at` | `TIMESTAMP` | Auto-updated by DB trigger |

**Unique constraint:** `(commit_hash, service_name)` – prevents duplicate service rows.

**Trigger:** `trg_update_cd_commit_history_updated_at` – auto-updates `updated_at = NOW()` on every `UPDATE`.

### State Machines

**Session Status Flow:**
```
waiting_for_registration  →  polling  →  completed
                                     ↘  failed
                                     ↘  timeout
```

**Service Status Flow:**
```
(doesn't exist) → registered → deployed
                            ↘  failed
```

---

## API Endpoints

All endpoints are exposed through Azure API Management at:
```
https://ailevate-sre-apim.azure-api.net/cd
```

Authentication: `Ocp-Apim-Subscription-Key` header

### 1. POST /cd-coordinator

**Called by:** GitHub Action (after PR merge)

**Purpose:** Create coordination session and start orchestrator

**Request:**
```json
{
  "commit_hash": "abc123def456",
  "pr_number": 5420
}
```

**Response (200):**
```json
{
  "status": "coordinator_started",
  "commit_hash": "abc123def456",
  "pr_number": 5420,
  "orchestration_id": "bd87061f13d546d0b0bef4782d920743",
  "message": "Coordination process started. Waiting 5 min for service registrations, then polling for up to 20 minutes."
}
```

---

### 2. POST /ci-started

**Called by:** Each Azure Pipeline (at START of deployment)

**Purpose:** Register service deployment start

**Request:**
```json
{
  "commit_hash": "abc123def456",
  "service_name": "service-api",
  "pr_number": 0
}
```

**Notes:**
- Set `pr_number: 0` to auto-lookup from session (recommended for pipelines)
- Polls for session up to 2 minutes (in case GH Action is slow)
- Returns `409 Conflict` if service already registered (prevents manual re-runs)

**Response (200):**
```json
{
  "status": "registered",
  "commit_hash": "abc123def456",
  "service_name": "service-api",
  "pr_number": 5420
}
```

**Error Responses:**
- `404` - Session not found after 2 min polling
- `409` - Service already registered for this commit

---

### 3. POST /deployment-complete

**Called by:** Each Azure Pipeline (at END of deployment)

**Purpose:** Report deployment completion status

**Request:**
```json
{
  "commit_hash": "abc123def456",
  "service_name": "service-api",
  "status": "deployed",
  "build_id": "54201"
}
```

**Fields:**
- `status`: Must be `"deployed"` or `"failed"`
- `build_id`: Azure DevOps build ID for this deployment

**Response (200):**
```json
{
  "status": "updated",
  "commit_hash": "abc123def456",
  "service_name": "service-api",
  "deployment_status": "deployed",
  "build_id": "54201",
  "previous_status": "registered"
}
```

**Error Responses:**
- `404` - Service not registered (was `/ci-started` called?)
- `400` - Invalid status or missing required fields

---

## Internal Functions

These are Azure Durable Functions activities - not HTTP-exposed.

### cd-coordinator-orchestrator

The main orchestration logic that runs as a durable function (survives restarts).

**Timeline:**
```
t=0s    → Session created with status 'waiting_for_registration'
t=0s    → Sleep 5 minutes (registration window)
t=300s  → Check how many services registered
          • If 0 → fail immediately with "no services found"
          • If >0 → update status to 'polling'
t=300s+ → Poll every 60 seconds checking deployment status
          • All deployed → trigger E2E → status 'completed'
          • Any failed → notify → status 'failed'
          • Still in progress → continue polling
t=1200s → Timeout reached → notify → status 'timeout'
```

### cd-coordinator-activity-check-status

Queries `cd_commit_history` and returns counts by status.

**Returns:**
```json
{
  "deployed": 3,
  "failed": 0,
  "registered": 1,
  "pending": 0,
  "total": 4,
  "services": ["service-api", "service-worker", "service-frontend", "service-gateway"]
}
```

### cd-coordinator-activity-update-status

Updates the `status` column in `cd_coordination_sessions`. Can also update `e2e_triggered`, `e2e_pipeline_id`, and `completed_at`.

### cd-coordinator-activity-check-idempotency

Checks if E2E has already been triggered for this commit. Prevents double-triggering if orchestrator loops.

### cd-coordinator-activity-trigger-e2e

Calls Logic App with commit, status, message, and services list. Logic App:
- Triggers E2E pipeline (if status is `completed`)
- Sends Slack notifications (for all statuses)
- Returns E2E pipeline build ID

---

## Configuration

### Environment Variables (Function App)

| Variable | Value | Notes |
|----------|-------|-------|
| `PGHOST` | `sre-database.postgres.database.azure.com` | PostgreSQL server |
| `PGUSER` | `nenad` | Database user |
| `PGPORT` | `5432` | PostgreSQL port |
| `PGDATABASE` | `ailevate_platform_sre` | Database name |
| `PGPASSWORD` | *(stored as secret)* | Database password |
| `LOGIC_APP_URL` | *(Logic App webhook URL)* | E2E trigger endpoint |
| `SCM_DO_BUILD_DURING_DEPLOYMENT` | `true` | Enable build on deploy |

### Azure Key Vault Secrets

Pipelines fetch these from `ailevate-integrations` Key Vault:

- `https-api-ci-started` - URL for `/ci-started` endpoint
- `https-api-deployment-complete` - URL for `/deployment-complete` endpoint
- `ado-apim-subscription-key` - APIM subscription key

---

## Pipeline Integration

### CI Pipeline (Build & Push)

Add these two template calls to your CI pipeline:

**At the START of the pipeline:**
```yaml
- template: ../resource-sre/pipelines/templates/ci-started.yaml
```

**At the END of the pipeline** (after Docker push):
```yaml
- template: ../resource-sre/pipelines/templates/deployment-complete.yaml
- template: ../resource-sre/pipelines/templates/cd-dispatcher.yaml
```

### ci-started Template

Calls `/ci-started` to register the service when CI pipeline starts.

**Key points:**
- Only runs for `BatchedCI` builds (main branch)
- Sends `pr_number: 0` (endpoint looks it up from session)
- Non-blocking - continues even if API call fails

### deployment-complete Template

Calls `/deployment-complete` to report deployment status when service update finishes.

**Key points:**
- Runs `condition: always()` to report both success and failure
- Maps pipeline status: `Succeeded` → `deployed`, anything else → `failed`
- Uses parameters from service-update pipeline (commit, service_name, build_id)

---

## Troubleshooting

### Session stuck in 'waiting_for_registration'

**Cause:** No services registered within 5 minutes.

**Check:**
```sql
SELECT * FROM cd_coordination_sessions WHERE commit_hash = 'abc123';
SELECT * FROM cd_commit_history WHERE commit_hash = 'abc123';
```

**If no services:** Pipelines never triggered or `/ci-started` API call failed.

**Fix:** Check if ADO pipelines triggered, check API logs for errors.

---

### Session stuck in 'polling'

**Cause:** One or more services never called `/deployment-complete`.

**Check:**
```sql
SELECT service_name, status, updated_at 
FROM cd_commit_history 
WHERE commit_hash = 'abc123' AND status = 'registered';
```

**Fix:** Check deployment pipeline logs for the stuck service.

---

### E2E tests didn't trigger

**Possible causes:**
1. One or more services failed
2. Timeout reached (20 min)
3. Zero services registered

**Check:**
```sql
-- Check session status
SELECT status, e2e_triggered, e2e_pipeline_id 
FROM cd_coordination_sessions 
WHERE commit_hash = 'abc123';

-- Check service statuses
SELECT service_name, status 
FROM cd_commit_history 
WHERE commit_hash = 'abc123';
```

---

### Service shows 'registered' but pipeline finished

**Cause:** `/deployment-complete` was never called or failed.

**Fix:** Check service-update pipeline logs, verify API call at the end.

---

### Manual Recovery Procedure (SRE Only)

If a commit needs to be re-coordinated after infrastructure failures:

```sql
-- 1. Clean up existing data
DELETE FROM cd_commit_history WHERE commit_hash = 'abc123';
DELETE FROM cd_coordination_sessions WHERE commit_hash = 'abc123';

-- 2. Have GH Action re-trigger (or manually call /cd-coordinator)

-- 3. Manually re-run affected pipelines
```

---

## Additional Resources

- **PostgreSQL Query Cheatsheet:** `POSTGRESQL_CHEATSHEET.md` - Comprehensive query examples
- **OpenAPI Spec:** `cd-coordination-api.yaml` - Full API documentation
- **Logic App Definitions:** `cd-trigger-e2e-tests.json`, `cd-trigger-staging-production.json`

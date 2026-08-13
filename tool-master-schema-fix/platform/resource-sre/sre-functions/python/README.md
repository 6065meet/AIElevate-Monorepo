# CD Coordination System

A multi-service deployment coordination system that waits for all affected services to deploy before triggering end-to-end tests.

**Key Features:**
- **ADO API Integration** - Automatically detects which services are affected by each commit (no guessing!)
- **CI/CD Separation** - Tracks CI (tests + Docker) and CD (deployment) phases independently
- **Early Exit** - Registration window exits as soon as all services register (saves time)
- **Agent Starvation Detection** - Alerts when ADO builds queue but never start

---

## Table of Contents

- [Quick Start](#quick-start)
- [Complete Flow with State Changes](#complete-flow-with-state-changes)
- [Architecture Overview](#architecture-overview)
- [Database Schema](#database-schema)
- [API Endpoints](#api-endpoints)
- [Configuration](#configuration)
- [Pipeline Integration](#pipeline-integration)
- [Troubleshooting](#troubleshooting)
- [Manual Recovery](#manual-recovery)

---

## Quick Start

**What happens when a PR merges:**

1. GitHub Action checks if trackable files changed (`service-ai-*`, `service-ux-*`, `library-*`, `resource-qa-automation-*`)
2. If yes → calls `/cd-coordinator` → creates session
3. System waits 5 min, queries ADO API → gets list of affected services (retries up to 3x if ADO not ready)
4. Each service's CI pipeline calls `/ci-started` when it starts
5. System waits for all services to register (up to 15 min)
6. Each service reports CI completion: `ci_completed` or `ci_failed`
7. Each service reports CD completion: `deployed` or `failed`
8. When all services are `deployed` → trigger E2E tests

**If anything fails or times out → Slack notification, no E2E.**

---

## Complete Flow with State Changes

This section shows the **complete end-to-end flow** with every state change, database update, and API call.

### Initial State (Before PR Merge)

**Database:**
- `cd_coordination_sessions`: Empty (no row for this commit)
- `cd_commit_history`: Empty (no rows for this commit)

---

### Step 1: PR Merges to Main (t=0s)

**Trigger:** GitHub Action detects PR merge

**GH Action Filter:** Only calls coordinator if trackable files changed:
- `service-ai-*` (AI microservices, excludes `service-ai` itself)
- `service-ux-*` (UX services)
- `library-*` (shared libraries)
- `resource-qa-automation-*` (QA automation resources)

If no trackable files changed → GH Action exits, coordinator never called.

**API Call:**
```bash
POST /cd-coordinator
{
  "commit_hash": "abc123def456",
  "pr_number": 5420
}
```

**Database Changes:**
```sql
-- cd_coordination_sessions - NEW ROW CREATED
INSERT INTO cd_coordination_sessions VALUES (
  commit_hash = 'abc123def456',
  pr_number = 5420,
  status = 'waiting_for_ado_queue',
  expected_service_count = NULL,
  expected_services = NULL,
  e2e_triggered = FALSE,
  created_at = NOW(),
  timeout_at = NOW() + 20 minutes
);
```

**Orchestrator:** Starts in background (Durable Function)

---

### Step 2: ADO Queue Wait Phase (t=0s to t=5min)

**Orchestrator Action:** Sleep for 5 minutes (configurable via `ADO_QUEUE_DELAY`)

**Reason:** Give ADO time to queue all builds triggered by the PR merge

**Database State:** No changes (status remains `waiting_for_ado_queue`)

---

### Step 3: Query ADO API (t=5min, with retries)

**Orchestrator Action:** Call `cd-coordinator-activity-query-ado`

**ADO API Call:**
```
GET https://dev.azure.com/ailevate/Platform/_apis/build/builds
?reasonFilter=batchedCI
&api-version=7.1
&$top=200
```

**Filter Logic:**
1. Get all recent batchedCI builds
2. Filter WHERE `sourceVersion == 'abc123def456'` (exact match in Python)
3. Exclude services matching `IGNORED_SERVICE_PREFIXES` (e.g., `service-sre-*`, `run-*`)

**Retry Logic:**

Since GH action guarantees coordinator is only called when trackable files changed, 0 results = ADO not ready yet.

```
Attempt 1 (t=5min)  → 0 results → wait 60s
Attempt 2 (t=6min)  → 0 results → wait 60s
Attempt 3 (t=7min)  → 0 results → wait 60s
Attempt 4 (t=8min)  → still 0  → registration_failed + Slack alert
```

If results > 0 on any attempt → move forward immediately.

**Example Result:**
```json
{
  "expected_services": ["service-api", "service-worker", "service-ux"],
  "expected_count": 3
}
```

**Database Changes:**
```sql
UPDATE cd_coordination_sessions
SET 
  status = 'waiting_for_registration',
  expected_service_count = 3,
  expected_services = ARRAY['service-api', 'service-worker', 'service-ux']
WHERE commit_hash = 'abc123def456';
```

---

### Step 4: Registration Window Begins (t=~5min to t=20min max)

**Status:** `waiting_for_registration`

**Orchestrator Action:** Poll every 60 seconds, check if all expected services registered

**Exit Condition:** All expected services appear in `cd_commit_history` with `status='registered'`

**Maximum Duration:** 15 minutes (configurable via `REGISTRATION_WINDOW`)

---

### Step 5: CI Pipelines Start (Per Service)

**Trigger:** ADO agents pick up queued builds

**Timing:** Varies per service (depends on agent availability)

**CI Pipeline Action:** At START of BuildAndTest job, call `/ci-started`

**API Call (Example: service-api):**
```bash
POST /ci-started
{
  "commit_hash": "abc123def456",
  "service_name": "service-api",
  "pr_number": "0",  # Auto-lookup from session
  "ci_build_id": "57011"
}
```

**API Logic:**
1. Poll for session (max 2 min, every 10 sec)
2. Convert `pr_number` to int (handles both string `"0"` and int `0`)
3. If `pr_number == 0`, look it up from session
4. Check if already registered (409 Conflict if duplicate)
5. Insert row in `cd_commit_history`

**Database Changes:**
```sql
INSERT INTO cd_commit_history VALUES (
  commit_hash = 'abc123def456',
  service_name = 'service-api',
  status = 'registered',
  ci_build_id = '57011',
  cd_build_id = NULL,
  pr_number = 5420,  # Looked up from session
  created_at = NOW()
);
```

**Repeat for Each Service:**
- service-worker: `ci_build_id='57012'` at t=~3min
- service-ux: `ci_build_id='57013'` at t=~5min

---

### Step 6: Registration Complete (t=~6min)

**Orchestrator Polling:** Checks every 60 seconds

**Check Query:**
```sql
SELECT COUNT(*) FROM cd_commit_history
WHERE commit_hash = 'abc123def456'
  AND service_name IN ('service-api', 'service-worker', 'service-ux');
```

**When:** COUNT == 3 (all expected services registered)

**Database Changes:**
```sql
UPDATE cd_coordination_sessions
SET status = 'polling'
WHERE commit_hash = 'abc123def456';
```

**Orchestrator:** Exits registration window **early** (saved time!)

**Registration Timeout Scenario:**

If not all services registered within 15 minutes:

```sql
UPDATE cd_coordination_sessions
SET 
  status = 'registration_failed',
  completed_at = NOW()
WHERE commit_hash = 'abc123def456';
```

**Slack Alert Sent:**
```
❌ REGISTRATION FAILED

Expected services (from ADO): 3
- service-api, service-worker, service-ux

Registered services: 2
- service-api, service-worker

Missing services: 1
- service-ux

Root cause: ADO agent starvation - builds queued but never started
Action required: @sre-team - Request more ADO agents
```

Orchestrator exits. **END - FAILED**

---

### Step 7: CI Pipeline Completes (Per Service)

**CI Pipeline Structure:**
1. **BuildAndTest** - Run tests
2. **Docker** - Build and push image
3. **ReportStatus** - Evaluate both jobs, always runs. Also dispatches CD if CI succeeded.

**ReportStatus Logic:**
```yaml
variables:
  - name: buildTestResult
    value: $[ dependencies.BuildAndTest.result ]
  - name: dockerResult
    value: $[ dependencies.Docker.result ]
```

```powershell
if ($buildTestResult -eq 'Succeeded' -and $dockerResult -eq 'Succeeded') {
  $ciStatus = 'ci_completed'
} else {
  $ciStatus = 'ci_failed'
}
```

**API Call (Example: service-api SUCCESS):**
```bash
POST /deployment-complete
{
  "commit_hash": "abc123def456",
  "service_name": "service-api",
  "status": "ci_completed",
  "ci_build_id": "57011"
}
```

**Database Changes:**
```sql
UPDATE cd_commit_history
SET 
  status = 'ci_completed',
  updated_at = NOW()
WHERE commit_hash = 'abc123def456'
  AND service_name = 'service-api';

-- Result:
-- status: 'ci_completed'
-- ci_build_id: '57011'
-- cd_build_id: NULL
```

**If CI Succeeds:** ReportStatus dispatches CD pipeline (update-service)

**If CI Fails:**

```bash
POST /deployment-complete
{
  "commit_hash": "abc123def456",
  "service_name": "service-ux",
  "status": "ci_failed",
  "ci_build_id": "57013"
}
```

```sql
UPDATE cd_commit_history
SET status = 'ci_failed'
WHERE commit_hash = 'abc123def456' AND service_name = 'service-ux';
```

**Orchestrator:** Detects `ci_failed` on next poll → fails coordination

---

### Step 8: CD Pipeline Runs (Per Service)

**Trigger:** CI ReportStatus job succeeded → dispatches update-service

**CD Pipeline:** Deploys service to environment

**At END:** Call `/deployment-complete` with both build IDs

**API Call (Example: service-api SUCCESS):**
```bash
POST /deployment-complete
{
  "commit_hash": "abc123def456",
  "service_name": "service-api",
  "status": "deployed",
  "ci_build_id": "57011",
  "cd_build_id": "57020"
}
```

**Database Changes:**
```sql
UPDATE cd_commit_history
SET 
  status = 'deployed',
  cd_build_id = '57020',
  updated_at = NOW()
WHERE commit_hash = 'abc123def456'
  AND service_name = 'service-api';

-- Result:
-- status: 'deployed' (changed from 'ci_completed')
-- ci_build_id: '57011' (unchanged)
-- cd_build_id: '57020' (NEW)
```

**If CD Fails:**

```bash
POST /deployment-complete
{
  "commit_hash": "abc123def456",
  "service_name": "service-ux",
  "status": "failed",
  "ci_build_id": "57013",
  "cd_build_id": "57022"
}
```

```sql
UPDATE cd_commit_history
SET 
  status = 'failed',
  cd_build_id = '57022'
WHERE commit_hash = 'abc123def456' AND service_name = 'service-ux';

-- CI succeeded, but CD failed
-- ci_build_id: '57013' (CI passed)
-- cd_build_id: '57022' (CD failed - tracked!)
```

---

### Step 9: Deployment Polling (t=~6min to t=20min max)

**Status:** `polling`

**Orchestrator Action:** Poll every 60 seconds

**Check Query:**
```sql
SELECT 
  COUNT(CASE WHEN status = 'registered' THEN 1 END) as registered,
  COUNT(CASE WHEN status = 'ci_completed' THEN 1 END) as ci_completed,
  COUNT(CASE WHEN status = 'ci_failed' THEN 1 END) as ci_failed,
  COUNT(CASE WHEN status = 'deployed' THEN 1 END) as deployed,
  COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed
FROM cd_commit_history
WHERE commit_hash = 'abc123def456'
  AND service_name IN ('service-api', 'service-worker', 'service-ux');
```

**Exit Conditions:**
1. `deployed == 3` (all expected services deployed) → **SUCCESS**
2. `ci_failed > 0 OR failed > 0` → **FAILURE**
3. Time > 20 minutes from start → **TIMEOUT**

---

### Step 10: All Services Deployed - Success (t=~15min)

**When:** All expected services have `status='deployed'`

**Orchestrator Actions:**
1. Check idempotency (prevent double-trigger)
2. Call `cd-coordinator-activity-trigger-e2e`

**E2E Trigger (Logic App):**
- Triggers ADO E2E pipeline with:
  - `services`: `service-api,service-worker,service-ux`
  - `commit`: `abc123def456`
  - `pr_number`: `5420`
- Returns: `e2e_pipeline_id = '57050'`

**Database Changes:**
```sql
UPDATE cd_coordination_sessions
SET 
  status = 'completed',
  e2e_triggered = TRUE,
  e2e_pipeline_id = '57050',
  completed_at = NOW()
WHERE commit_hash = 'abc123def456';
```

**Orchestrator:** Exits successfully. **END - SUCCESS** ✅

---

### Step 10a: Deployment Failure (t=~12min)

**When:** Any service has `status='ci_failed'` OR `status='failed'`

**Database Changes:**
```sql
UPDATE cd_coordination_sessions
SET 
  status = 'failed',
  completed_at = NOW()
WHERE commit_hash = 'abc123def456';
```

**Slack Notification:**
```
❌ DEPLOYMENT FAILED

Commit: abc123def456
PR: #5420

2 service(s) failed (1 CI, 1 CD):
- service-ux (CI failed)
- service-api (CD failed)

No E2E tests triggered.
```

**Orchestrator:** Exits. **END - FAILED** ❌

---

### Step 10b: Overall Timeout (t=20min)

**When:** 20 minutes elapsed from session creation

**Database Changes:**
```sql
UPDATE cd_coordination_sessions
SET 
  status = 'timeout',
  completed_at = NOW()
WHERE commit_hash = 'abc123def456';
```

**Orchestrator:** Exits. **END - TIMEOUT** ⏱️

---

### Final Database State (Success Scenario)

**cd_coordination_sessions:**
```
commit_hash: 'abc123def456'
pr_number: 5420
status: 'completed'
expected_service_count: 3
expected_services: ['service-api', 'service-worker', 'service-ux']
e2e_triggered: TRUE
e2e_pipeline_id: '57050'
created_at: 2026-02-23 10:00:00
timeout_at: 2026-02-23 10:20:00
completed_at: 2026-02-23 10:15:00
```

**cd_commit_history:**
```
service-api:
  status: 'deployed'
  ci_build_id: '57011'
  cd_build_id: '57020'

service-worker:
  status: 'deployed'
  ci_build_id: '57012'
  cd_build_id: '57021'

service-ux:
  status: 'deployed'
  ci_build_id: '57013'
  cd_build_id: '57022'
```

---

### State Machine Summary

**Session Status Flow:**
```
waiting_for_ado_queue (t=0s)
    ↓
waiting_for_registration (t=5min, after ADO query succeeds)
    ↓ (all expected services registered OR 15 min timeout)
polling (t=~6min) OR registration_failed (t=~8min or t=20min)
    ↓ (all deployed OR any failed OR 20 min timeout)
completed (t=~15min) OR failed (t=~12min) OR timeout (t=20min)
```

**Service Status Flow:**
```
(doesn't exist)
    ↓ /ci-started called
registered
    ↓ /deployment-complete called by CI
ci_completed OR ci_failed
    ↓ /deployment-complete called by CD (only if CI succeeded)
deployed OR failed
```

---

### Timing Summary (Typical Success Case)

| Time | Event | Session Status | Services Status |
|------|-------|----------------|-----------------|
| t=0s | PR merges | `waiting_for_ado_queue` | 0 registered, 0 ci_completed, 0 deployed |
| t=5min | ADO queried | `waiting_for_registration` | 0 registered, 0 ci_completed, 0 deployed |
| t=7min | service-api registers | `waiting_for_registration` | 1 registered, 0 ci_completed, 0 deployed |
| t=9min | All registered | `polling` | 3 registered, 0 ci_completed, 0 deployed |
| t=11min | service-api CI done | `polling` | 2 registered, 1 ci_completed, 0 deployed |
| t=13min | service-api CD done | `polling` | 2 registered, 1 ci_completed, 1 deployed |
| t=18min | All deployed, E2E triggered | `completed` | 0 registered, 0 ci_completed, 3 deployed |

---

## Architecture Overview

```
GitHub Action (PR merge)
    │
    ├─► Filter: trackable files changed?
    │   (service-ai-*, service-ux-*, library-*, resource-qa-automation-*)
    │   NO  → exit, coordinator not called
    │   YES ↓
    └─► POST /cd-coordinator         ← creates session + starts orchestrator

Orchestrator (internal)
    ├─► 5 min wait                   ← let ADO queue builds
    ├─► Query ADO API                ← get expected services (GROUND TRUTH)
    │   └─► retry up to 3x if 0 results (1 min apart)
    │       still 0 → registration_failed + Slack alert
    ├─► 15 min registration window   ← wait for services to register
    ├─► activity: check-status       ← reads deployment counts (5 statuses)
    ├─► activity: update-status      ← writes session status
    ├─► activity: check-idempotency  ← prevents double E2E trigger
    └─► activity: trigger-e2e        ← fires E2E pipeline via Logic App

Azure CI Pipelines (per service)
    ├─► POST /ci-started             ← START: registers service
    └─► POST /deployment-complete    ← END: reports ci_completed/ci_failed
        └─► if ci_completed → dispatch CD pipeline

Azure CD Pipelines (update-service)
    └─► POST /deployment-complete    ← END: reports deployed/failed
```

---

## Database Schema

**PostgreSQL** – `ailevate_platform_sre` on `sre-database.postgres.database.azure.com`

### cd_coordination_sessions

Tracks the overall state of a commit's deployment coordination.

| Column | Type | Description |
|--------|------|-------------|
| `commit_hash` | `VARCHAR(40)` | **Primary Key** - Git commit SHA |
| `pr_number` | `INTEGER` | GitHub Pull Request number |
| `status` | `VARCHAR(30)` | Current session status |
| `expected_service_count` | `INTEGER` | Number of services ADO queued |
| `expected_services` | `TEXT[]` | Array of service names from ADO |
| `e2e_triggered` | `BOOLEAN` | Set to `TRUE` when E2E fires |
| `e2e_pipeline_id` | `VARCHAR(50)` | Azure DevOps build ID for E2E run |
| `created_at` | `TIMESTAMP` | Auto-set on insert |
| `timeout_at` | `TIMESTAMP` | 20 minutes from creation |
| `completed_at` | `TIMESTAMP` | Set when orchestrator finishes |

**Session Status Values:**
- `waiting_for_ado_queue` - Initial 5min wait before querying ADO
- `waiting_for_registration` - Waiting for CI pipelines to register (up to 15 min)
- `polling` - All registered, waiting for deployments
- `completed` - All deployed, E2E triggered
- `failed` - One or more services failed (CI or CD)
- `registration_failed` - ADO returned 0 services after retries, or services never registered
- `timeout` - 20-minute limit reached

---

### cd_commit_history

One row per service per commit – tracks individual service deployment progress.

| Column | Type | Description |
|--------|------|-------------|
| `id` | `SERIAL` | **Primary Key** (auto-increment) |
| `commit_hash` | `VARCHAR(40)` | Foreign key to sessions |
| `service_name` | `VARCHAR(100)` | Service name (e.g., `service-api`) |
| `status` | `VARCHAR(20)` | Service deployment status (see below) |
| `ci_build_id` | `VARCHAR(50)` | CI pipeline build ID (tests + Docker) |
| `cd_build_id` | `VARCHAR(50)` | CD pipeline build ID (deployment) |
| `pr_number` | `INTEGER` | GitHub PR number |
| `created_at` | `TIMESTAMP` | Auto-set on insert |
| `updated_at` | `TIMESTAMP` | Auto-updated by DB trigger |

**Service Status Values:**
- `registered` - CI pipeline started (called `/ci-started`)
- `ci_completed` - CI succeeded (tests passed, Docker built)
- `ci_failed` - CI failed (tests or Docker failed)
- `deployed` - CD succeeded (successfully deployed)
- `failed` - CD failed (deployment failed)

**Unique constraint:** `(commit_hash, service_name)` – prevents duplicate service rows.

**Trigger:** `trg_update_cd_commit_history_updated_at` – auto-updates `updated_at = NOW()` on every `UPDATE`.

---

### Build ID Tracking

**Two build IDs provide full traceability:**

| Build ID | Set By | When | Purpose |
|----------|--------|------|---------|
| `ci_build_id` | CI pipeline | At start (/ci-started) and end (/deployment-complete) | Track CI build (tests, Docker) |
| `cd_build_id` | CD pipeline | At end (/deployment-complete) | Track deployment build |

**Example Scenarios:**

**Successful deployment:**
```
service-api:
  status: deployed
  ci_build_id: 57011  (CI pipeline - tests passed, Docker built)
  cd_build_id: 57020  (update-service - deployed successfully)
```

**CI failure:**
```
service-workflow:
  status: ci_failed
  ci_build_id: 57017  (CI pipeline - tests failed)
  cd_build_id: NULL   (never got to deployment)
```

**CD failure after CI success:**
```
service-ux:
  status: failed
  ci_build_id: 57018  (CI pipeline - passed)
  cd_build_id: 57021  (update-service - deployment failed)
```

---

## API Endpoints

All endpoints are exposed through Azure API Management:
```
https://ailevate-sre-apim.azure-api.net/cd
```

Authentication: `Ocp-Apim-Subscription-Key` header

---

### POST /cd-coordinator

**Called by:** GitHub Action (after PR merge, only if trackable files changed)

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
  "message": "Coordination started. Querying ADO for expected services..."
}
```

---

### POST /ci-started

**Called by:** Each Azure CI Pipeline (at START of BuildAndTest job)

**Purpose:** Register service deployment start

**Request:**
```json
{
  "commit_hash": "abc123def456",
  "service_name": "service-api",
  "pr_number": "0",
  "ci_build_id": "57011"
}
```

**Notes:**
- `pr_number` can be string or int
- Set `pr_number: 0` to auto-lookup from session (recommended)
- Polls for session up to 2 minutes
- Returns `409 Conflict` if service already registered

**Response (200):**
```json
{
  "status": "registered",
  "commit_hash": "abc123def456",
  "service_name": "service-api",
  "pr_number": 5420,
  "ci_build_id": "57011"
}
```

**Error Responses:**
- `404` - Session not found after 2 min polling
- `409` - Service already registered (prevents manual re-runs)

---

### POST /deployment-complete

**Called by:**
1. CI Pipeline (at END - reports CI status)
2. CD Pipeline (at END - reports deployment status)

**Purpose:** Report completion status (CI or CD phase)

**Request (from CI - after tests + Docker):**
```json
{
  "commit_hash": "abc123def456",
  "service_name": "service-api",
  "status": "ci_completed",
  "ci_build_id": "57011"
}
```

**Request (from CD - after deployment):**
```json
{
  "commit_hash": "abc123def456",
  "service_name": "service-api",
  "status": "deployed",
  "ci_build_id": "57011",
  "cd_build_id": "57020"
}
```

**Valid Status Values:**
- `ci_completed` - CI succeeded (from CI pipeline)
- `ci_failed` - CI failed (from CI pipeline)
- `deployed` - CD succeeded (from CD pipeline)
- `failed` - CD failed (from CD pipeline)

**Response (200):**
```json
{
  "status": "updated",
  "commit_hash": "abc123def456",
  "service_name": "service-api",
  "deployment_status": "deployed",
  "previous_status": "ci_completed",
  "ci_build_id": "57011",
  "cd_build_id": "57020"
}
```

---

## Configuration

### Environment Variables (Function App)

**Database:**
```
PGHOST=sre-database.postgres.database.azure.com
PGUSER=nenad
PGDATABASE=ailevate_platform_sre
PGPASSWORD={secret}
PGPORT=5432
```

**ADO API:**
```
ADO_ORGANIZATION=ailevate
ADO_PROJECT=Platform
```
*Note: No PAT needed - uses Managed Identity!*

**Service Filtering:**
```
IGNORED_SERVICE_PREFIXES=service-sre-,run-
```
*Comma-separated list of prefixes to exclude from tracking*

**Timeouts (in minutes):**
```
ADO_QUEUE_DELAY=5
REGISTRATION_WINDOW=15
DEPLOYMENT_TIMEOUT=20
```

**Slack:**
```
SLACK_CHANNEL=#notify-sre-deployment
SLACK_ALERT_TAG=@sre-team
```

**Azure Function:**
```
SCM_DO_BUILD_DURING_DEPLOYMENT=true
```

---

### Managed Identity Setup

**Enable System-Assigned Identity:**
```bash
az functionapp identity assign \
  --name sre-python-funk \
  --resource-group ailevate-sre
```

**Grant ADO Permissions:**
1. ADO → Organization Settings → Users
2. Add `sre-python-funk` (managed identity)
3. Grant: **Build (Read)** permission

---

## Pipeline Integration

### CI Pipeline Structure

CI pipelines must have 3 jobs:

```yaml
jobs:
  - BuildAndTest:
      - template: ci-started.yaml        # Register at START
      - # build, test steps

  - Docker:
      - # docker build/push

  - ReportStatus:
      dependsOn: [BuildAndTest, Docker]
      condition: always()
      - template: ci-deployment-complete.yaml  # Report CI status + dispatch CD if succeeded
```

---

### ci-started Template

Calls `/ci-started` to register when CI starts.

**Key Points:**
- Only runs for `BatchedCI` builds (main branch)
- Sends `pr_number: "0"` (auto-lookup)
- Sends `ci_build_id: $(Build.BuildId)`

---

### ci-deployment-complete Template

Evaluates both BuildAndTest and Docker jobs, reports CI status, and dispatches CD if CI succeeded.

**Logic:**
```powershell
if ($buildTestResult -eq "Succeeded" -and $dockerResult -eq "Succeeded") {
  $ciStatus = "ci_completed"
  # dispatch CD pipeline
} else {
  $ciStatus = "ci_failed"
  # skip CD dispatch
}
```

**API Call:**
```json
{
  "status": "ci_completed",  // or "ci_failed"
  "ci_build_id": "$(Build.BuildId)"
}
```

**Important:**
- Runs with `condition: always()` to report both success and failure
- CD dispatch only runs if `ciStatus = ci_completed` AND `Build.Reason = BatchedCI`
- Replaces the old `cd-dispatcher.yaml` template

---

### update-service (CD) deployment-complete Call

Called at the end of the update-service pipeline.

**Logic:**
```powershell
if ($deploymentStatus -eq "Succeeded") {
  $apiStatus = "deployed"
} else {
  $apiStatus = "failed"
}
```

**API Call:**
```json
{
  "status": "deployed",  // or "failed"
  "ci_build_id": "${{ parameters.build_id }}",
  "cd_build_id": "$(Build.BuildId)"
}
```

**Important:**
- Sends **both** `ci_build_id` and `cd_build_id`
- Only runs if CI succeeded (update-service is only triggered after CI success)

---

## Troubleshooting

### ADO Returned 0 Services

**Symptom:** Session status = `registration_failed`, Slack alert about 0 services

**Cause:** ADO did not queue builds for this commit even after 5 min wait + 3 retries

**Check:**
- Did ADO actually trigger builds for this commit?
- Are pipeline path filters configured correctly in ADO?
- Do build definition names match expected service names?

```sql
SELECT 
    commit_hash,
    status,
    expected_service_count,
    expected_services
FROM cd_coordination_sessions
WHERE status = 'registration_failed'
ORDER BY created_at DESC;
```

---

### Registration Failed - Services Never Registered

**Symptom:** Session status = `registration_failed`, Slack alert about missing services

**Cause:** ADO agent starvation - builds queued but never got agents within 15 minutes

**Check:**
```sql
SELECT 
    commit_hash,
    expected_services,
    array_length(expected_services, 1) as expected_count
FROM cd_coordination_sessions
WHERE status = 'registration_failed'
  AND expected_service_count > 0
ORDER BY created_at DESC;
```

**Solution:** Request more ADO agents from management

---

### Session Stuck in 'waiting_for_ado_queue'

**Cause:** Orchestrator can't query ADO API

**Check:**
- Managed Identity enabled?
- Managed Identity added to ADO with **Build (Read)** permission?
- `ADO_ORGANIZATION` and `ADO_PROJECT` env vars correct?

---

### CI Status Not Being Recorded

**Symptom:** Services stuck in `registered`, never move to `ci_completed`

**Check:**
- Is CI pipeline calling `/deployment-complete` at the end?
- Is the status being sent as `ci_completed` or `ci_failed`?

```sql
SELECT service_name, status, ci_build_id, cd_build_id
FROM cd_commit_history
WHERE commit_hash = '{COMMIT_HASH}'
ORDER BY service_name;
```

---

### Wrong Services Tracked

**Symptom:** Expected services list doesn't match what actually deployed

**Check:**
```sql
SELECT 
    commit_hash,
    expected_services,
    (SELECT array_agg(service_name) FROM cd_commit_history WHERE commit_hash = s.commit_hash) as registered_services
FROM cd_coordination_sessions s
WHERE commit_hash = '{COMMIT_HASH}';
```

---

## Manual Recovery

### When Orchestrator Fails

**IMPORTANT:** Once an orchestrator exits with a terminal status (`completed`, `failed`, `registration_failed`, `timeout`), **it cannot be restarted.**

### Recovery Process

**Step 1: Trigger E2E Pipeline in ADO**

Run E2E pipeline with parameters:
- **services:** Comma-separated list from database
- **commit:** The commit hash
- **pr_number:** The PR number

```sql
SELECT pr_number, expected_services
FROM cd_coordination_sessions
WHERE commit_hash = '{COMMIT_HASH}';
```

**Step 2: Update Database with Real E2E Build ID**

```sql
UPDATE cd_coordination_sessions
SET 
    status = 'completed',
    e2e_triggered = true,
    e2e_pipeline_id = '{REAL_E2E_BUILD_ID}',
    completed_at = NOW()
WHERE commit_hash = '{COMMIT_HASH}';
```

**Step 3: Verify**

```sql
SELECT status, e2e_triggered, e2e_pipeline_id, completed_at
FROM cd_coordination_sessions
WHERE commit_hash = '{COMMIT_HASH}';
```

---

## Additional Resources

- **PostgreSQL Query Cheatsheet:** `POSTGRESQL_CHEATSHEET.md` - Common queries
- **Environment Variables:** `ENVIRONMENT_VARIABLES.md` - Complete config guide
- **Deployment Checklist:** `DEPLOYMENT_CHECKLIST.md` - Step-by-step deployment
- **OpenAPI Spec:** `cd-coordination-api.yaml` - Full API documentation
- **Database Setup:** `db_setup.sql` - Complete schema setup script

---

## Success Criteria

✅ ADO API queries succeed  
✅ Expected services populated in database  
✅ Registration window exits early when all services register  
✅ CI and CD phases tracked separately  
✅ ADO query retries prevent false failures on slow queuing  
✅ Registration failures trigger Slack alerts  
✅ No PAT expiration issues (using Managed Identity)  
✅ Full traceability via ci_build_id and cd_build_id  
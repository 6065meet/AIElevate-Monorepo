# Service-AI-Executor

`service-ai-executor` is the orchestration service that kicks off workflow jobs
in `service-ai-workflow`.

It now runs as a single FastAPI-based denied-claims orchestration service with:

- a Redis-backed ready queue
- a continuous dispatcher
- an APScheduler eligibility sweep
- live runtime coordination with `service-ai-workflow`

Its primary responsibilities are to:

- trigger prerequisite corpus/indexing jobs
- wait briefly for prerequisite lock state to settle
- enqueue or dispatch denied-claims remediation to workflow service
- own denied-claims queue admission and live runtime coordination
- record execution activity and running-state information

## Current Responsibilities

The executor is intentionally lightweight. It does not own workflow readiness
rules for corpora. Instead, it:

1. initializes service clients and execution utilities
2. triggers prerequisite reference-data jobs on `service-ai-workflow`
3. waits before claim-remediation dispatch
4. dispatches workflow runs to `service-ai-workflow`
5. updates execution and connection metadata

The denied-claims path is split by concern:

1. CronJob and APScheduler only decide whether to kick off an eligibility sweep
2. the sweep runs prerequisite triggers once, waits, then evaluates org readiness
3. ready orgs are either dispatched immediately or placed in the ready queue
4. a continuous dispatcher fills newly available workflow capacity from that
   ready queue

For denied claims specifically, executor is now the sole admission authority.
Workflow no longer acts as a queue for that pipeline:

1. executor owns `queued` and `dispatched` runtime states
2. workflow only claims `running` after an executor handoff token is presented
3. direct calls to the denied-claims workflow endpoint are rejected with `409`
4. live ownership is coordinated through Redis, while Elasticsearch remains the
   audit trail

## Prerequisite Workflow Triggers

Before denied-claims remediation dispatch, executor currently triggers:

1. `build_corpus`
2. `icd10_collection`

These calls are fire-and-forget POSTs to workflow service. Executor does not
decide whether the corpora are usable. Workflow service remains the source of
truth for:

- distributed build locks
- corpus readiness checks
- remediation entrypoint gating

### ICD-10 fiscal year selection

Unlike `build_corpus`, the ICD-10 prerequisite is fiscal-year-specific.
Executor resolves the current ICD-10-CM fiscal year using the standard October
rollover:

- January through September: fiscal year equals calendar year
- October through December: fiscal year equals calendar year + 1

The prerequisite sweep triggers ICD-10 collection for the current fiscal year
and the two prior fiscal years so clean environments can process recent
historical/regression claims.

## Runtime Flow

```mermaid
flowchart TD
    A[FastAPI startup]
    B[Start worker runtime]
    C[Start APScheduler]
    D[Manual or scheduled enqueue sweep]
    E[Trigger prerequisite corpus jobs]
    F[Sleep 30 seconds]
    G[Evaluate candidate org readiness]
    H{Workflow capacity available?}
    I[Dispatch immediately]
    J[Place ready org in runtime.queue]
    K[Continuous dispatcher watches capacity]
    L[Dispatcher dequeues ready org]
    M[Mark runtime dispatched]
    N[Workflow claims runtime running]
    O[Execute workflow]

    A --> B
    B -->|yes| C
    D --> E
    D --> F
    F --> G
    G --> H
    H --> I
    I --> J
    J --> K
    K -->|yes| L
    K -->|no| M
    M --> N
    N --> O
    O --> P
    L --> P
    P --> Q
    Q --> R
```

## Architecture

```text
+------------------------------+        +---------------------------+
| service-ai-executor          | -----> | service-ai-workflow       |
| queue + admission authority  |        | workflow execution owner  |
+------------------------------+        +---------------------------+
               |                                      |
               v                                      v
+------------------------------+        +---------------------------+
| Redis runtime + queue state  |        | service-ai-data / ES      |
| source of truth for liveness |        | audit + historical record |
+------------------------------+        +---------------------------+
```

## Runtime Model

Executor now runs as a single FastAPI-based denied-claims orchestration service.

`app/main_api.py` hosts:

- queue inspection and mutation endpoints
- APScheduler enqueue sweep
- background worker runtime

## Queue Model

The queue-service mode uses a workflow-facing ready queue with two Redis-backed
priority classes:

- `fresh`: newly discovered orgs that should run first
- `rerun`: lower-priority orgs reserved for later queue policy work

Current v1 behavior primarily uses the `fresh` queue. Only post-eligibility,
ready-to-run orgs enter this queue. Admission is idempotent:

- an org already `queued` or `running` is rejected with `409 Conflict`
- prerequisite failures stop the sweep without enqueueing anything
- org state is retained for one hour after returning to `idle`

## Denied-Claims Runtime Coordination

Denied-claims queue execution now uses two related Redis models:

1. queue state owned by executor
2. live runtime ownership shared by executor and workflow

Queue state is pipeline-scoped under executor keys such as:

- `service-ai-executor:denied-claims:v1:queue:fresh`
- `service-ai-executor:denied-claims:queue-membership:v1:*`
- `service-ai-executor:denied-claims:org-state:v1:*`

Live runtime ownership is pipeline-scoped under:

- `execution-runtime:denied-claims:v1:org:{org_id}`

Runtime ownership transitions are:

1. executor claims `queued`
2. executor transitions to `dispatched` immediately before workflow handoff
3. workflow claims `running` only when the executor handoff token matches
4. workflow heartbeats the runtime record while the pipeline is active
5. workflow releases the runtime record on completion or failure

This keeps one source of truth for "is denied claims live for this org right
now?" and avoids duplicate/invisible queueing across services.

## Runtime Container

Executor now uses a small runtime container in
[app/core/container.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/core/container.py)
to assemble process-owned dependencies once and inject them into managers and
API paths.

The container currently owns:

- `DataServiceClient`
- `ConnectionsServiceClient`
- workflow `APIClient`
- feature-flag service
- `WorkflowManager`
- `ExecutionManager`

This removes most direct dependency construction from request handlers and
startup code. It also makes local development simpler: pointing executor at a
locally running data service is now primarily a matter of configuring
`DATA_SERVICE_URL` and starting the normal runtime path.

## API Surface

The FastAPI app lives in [app/main_api.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/main_api.py).

Read-only execution inspection endpoints now live here as well:

- `GET /api/v1/executions`
- `GET /api/v1/executions/steps/{claim_id}`
- `GET /api/v1/executions/{execution_id}`
- `GET /api/v1/executions/{execution_id}/steps`
- `GET /api/v1/executions/{execution_id}/steps/{step_id}`
- `POST /api/v1/executions/interrupt`

Queue-service endpoints:

- `GET /health`
- `GET /metrics`
- `GET /api/v1/executor/denied_claims/status`
- `GET /api/v1/executor/denied_claims/sweep`
- `GET /api/v1/executor/denied_claims/prerequisites`
- `GET /api/v1/executor/denied_claims/controls`
- `PATCH /api/v1/executor/denied_claims/controls`
- `GET /api/v1/executor/denied_claims/queue`
- `GET /api/v1/executor/denied_claims/queue/{org_id}`
- `POST /api/v1/executor/denied_claims/enqueue`
- `POST /api/v1/executor/denied_claims/enqueue/{org_id}`
- `DELETE /api/v1/executor/denied_claims/queue/{org_id}`

`POST /api/v1/executor/enqueue` does not execute the sweep inline. It kicks off
the same scheduler-style eligibility sweep in the background and returns
immediately.

`GET /api/v1/executor/denied_claims/status` is the compact operational view. It
returns:

- current ready queue state
- current live runtime ownership for running/dispatched orgs
- compact prerequisite readiness:
  - `build_corpus.ready`
  - `icd10.ready`
- current runtime controls:
  - `max_concurrent`
  - `scheduler_enabled`
  - `dispatch_enabled`

`GET /api/v1/executor/denied_claims/sweep` returns the retained details for the
last denied-claims organization sweep.

`GET /api/v1/executor/denied_claims/prerequisites` returns the full
prerequisite detail payload, including latest metadata documents and document
counts.

`GET /api/v1/executor/denied_claims/controls` returns the current mutable
denied-claims runtime controls.

`PATCH /api/v1/executor/denied_claims/controls` updates:

- `max_concurrent`
- `scheduler_enabled`
- `dispatch_enabled`

Control semantics:

- `max_concurrent`
  - the live denied-claims workflow concurrency limit enforced by executor
  - increasing it allows the ready-queue dispatcher to fill newly available
    workflow slots immediately
- `scheduler_enabled`
  - controls whether APScheduler-triggered eligibility sweeps are allowed to run
  - manual enqueue or sweep requests are still allowed
- `dispatch_enabled`
  - controls whether the continuous ready-queue dispatcher is allowed to run
  - when `false`, ready orgs may still accumulate in the visible queue

This is meant to answer:

- "what ready orgs are waiting for workflow capacity?"
- "what runtime ownership has executor already handed off to workflow?"
- "are the denied-claims prerequisites ready?"
- "what concurrency and pause controls are currently active?"

The dedicated detail endpoints answer:

- "what did the last eligibility sweep do?"
- "what is the full prerequisite status and metadata?"

## Retry Behavior

The executor uses the shared retry builder for selected external operations.
The default strategy is:

- first attempt immediately
- second attempt after 30 seconds
- third attempt after 90 seconds
- maximum attempts: 3

## Key Modules

- [workflow_manager.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/managers/workflow_manager.py)
  Prerequisite triggering, readiness evaluation, and denied-claims workflow
  handoff helpers.
- [corpus_manager.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/managers/corpus_manager.py)
  Fire-and-forget helpers for `build_corpus` and `icd10_collection`.
- [service.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/executor/denied_claims/service.py)
  Top-level denied-claims orchestration that composes sweep, ready queue,
  dispatch, capacity, and status services.
- [sweep_history.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/executor/denied_claims/sweep_history.py)
  Durable last-sweep summary for operator-facing status.
- [ready_queue_service.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/executor/denied_claims/ready_queue_service.py)
  Redis-backed ready-to-run queue and retained org state.
- [dispatch_coordinator.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/executor/denied_claims/dispatch_coordinator.py)
  Shared runtime claims, workflow handoff, and executor-side release logic.
- [capacity_service.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/executor/denied_claims/capacity_service.py)
  Current denied-claims workflow slot accounting from shared runtime state.
- [control_service.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/executor/denied_claims/control_service.py)
  Mutable denied-claims runtime controls exposed via API.
- [runtime.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/executor/denied_claims/runtime.py)
  Continuous ready-queue dispatcher that fills newly available workflow
  capacity.
- [scheduler_runtime.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/executor/denied_claims/scheduler_runtime.py)
  APScheduler wrapper that kicks off denied-claims eligibility sweeps.
- [denied_claims_runtime.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/runtime/denied_claims_runtime.py)
  Shared builder for the denied-claims runtime coordinator.
- [executor.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/api/v1/endpoints/executor.py)
  Queue-service API endpoints.
- [container.py](/Users/matthew.degenaro/dev/platform/service-ai-executor/app/core/container.py)
  Runtime dependency assembly for executor-owned clients and managers.

## Local Development

1. Install dependencies with `poetry install`.
2. Configure `.env` with workflow/data/redis endpoints.
3. If you want executor to talk to a locally running data service, set
   `DATA_SERVICE_URL` to that local address.
4. Optional: set `FEATURE_FLAGS_MODE=stub` and provide
   `FEATURE_FLAGS_STUB_FLAGS` for deterministic local flag behavior.
5. Run `uvicorn app.main_api:app --reload`.

## Testing

Executor now has focused tests for:

- queue admission and ready-queue dequeue behavior
- failure and race handling around queue membership and leases
- FastAPI endpoint behavior for denied-claims service APIs
- ready-queue dispatcher runtime, scheduler runtime, and shared app startup/shutdown

Useful commands:

```bash
poetry run pytest tests/test_queue_service.py tests/test_api_executor.py tests/test_runtime_components.py tests/test_workflow_manager_queue_mode.py tests/test_supporting_runtime.py
poetry run pytest --cov=app --cov-report=term-missing tests
poetry run ruff check app tests
```

## Operational Notes

- Executor should stay thin. Corpus freshness and readiness checks belong in
  workflow service, not here.
- A 30-second delay exists between prerequisite trigger calls and denied-claims
  dispatch so the workflow-side lock and build startup state can settle before
  remediation entrypoint checks run.
- That same prerequisite trigger + delay happens once per eligibility sweep
  before orgs are evaluated.
- Ready orgs that cannot run immediately are retained in the visible ready queue
  and dispatched as soon as live workflow capacity opens up.
- Runtime controls can pause dispatch without disabling enqueue sweeps, and can
  independently disable scheduler-triggered sweeps without removing the
  scheduler job itself.

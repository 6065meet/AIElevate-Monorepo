# BootstrapController

Location: `app/runtime/bootstrap.py`

## Purpose

Provide monitored, lock-confirmed bootstrap triggering for startup flow.

## Key Methods

- `trigger_lock_confirmed(factory)`: starts bootstrap task and returns only after lock acquisition outcome is known.
- `wait_complete()`: waits for active task completion.
- `run(factory)`: synchronous helper to run under distributed lock in current task.

## Notes

- Heartbeat ownership for `bootstrap in_progress` status lease is centralized in `StartupManager`.
- Controller remains responsible for distributed lock ownership and error propagation.

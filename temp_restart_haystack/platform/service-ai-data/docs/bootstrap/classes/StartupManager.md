# StartupManager

Location: `app/managers/startup_manager.py`

## Purpose

Execute bootstrap data workflow:

- create/reindex indices
- seed data
- apply defaults

## Bootstrap State Contract

`run()` performs:

1. `set_status_in_progress()`
2. starts periodic `touch_bootstrap_in_progress_lease()` heartbeat
3. executes bootstrap steps
4. on success: `set_status_complete()` and `mark_bootstrap_ready()`
5. on error: `set_status_error(...)`

This makes startup and config/apply bootstrap paths behave identically for lease heartbeat semantics.

"""Bootstrap state management for tracking service initialization."""

import json
from pathlib import Path
from typing import Literal

BootstrapStatus = Literal["not_started", "in_progress", "complete", "error"]

BOOTSTRAP_LOCK_PATH = Path("bootstrap.lock")
BOOTSTRAP_MARKER_PATH = Path(".bootstrap_complete")
BOOTSTRAP_STATE_FILE = Path(".bootstrap_state.json")


def is_bootstrap_ready() -> bool:
    """Check if bootstrap has completed successfully."""
    return BOOTSTRAP_MARKER_PATH.exists()


def mark_bootstrap_ready() -> None:
    """Mark bootstrap as successfully completed."""
    BOOTSTRAP_MARKER_PATH.touch()


def get_bootstrap_status() -> dict:
    """Get current bootstrap status from state file."""
    if not BOOTSTRAP_STATE_FILE.exists():
        return {"status": "not_started", "error": None}

    try:
        with open(BOOTSTRAP_STATE_FILE) as f:
            return json.load(f)
    except (OSError, json.JSONDecodeError):
        return {"status": "not_started", "error": None}


def set_bootstrap_status(status: BootstrapStatus, error: str | None = None) -> None:
    """Write bootstrap status to state file."""
    state = {"status": status, "error": error}
    with open(BOOTSTRAP_STATE_FILE, "w") as f:
        json.dump(state, f)


def set_bootstrap_status_not_started_if_unset() -> None:
    """Set status to not_started if no state exists."""
    if not BOOTSTRAP_STATE_FILE.exists():
        set_bootstrap_status("not_started")


def set_bootstrap_status_in_progress() -> None:
    """Mark bootstrap as in progress."""
    set_bootstrap_status("in_progress")


def set_bootstrap_status_complete() -> None:
    """Mark bootstrap as complete."""
    set_bootstrap_status("complete")


def set_bootstrap_status_error(error_msg: str) -> None:
    """Mark bootstrap as failed with error."""
    set_bootstrap_status("error", error=error_msg)

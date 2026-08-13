"""Utility functions for managing bootstrap state."""

import json
import os
import platform
from pathlib import Path
from typing import Literal

BOOTSTRAP_LOCK_PATH = (
    "/tmp/bootstrap.lock" if platform.system() != "Windows" else "bootstrap.lock"
)
BOOTSTRAP_READY_PATH = (
    "/tmp/bootstrap.ready" if platform.system() != "Windows" else "bootstrap.ready"
)

# NEW: persisted status path
BOOTSTRAP_STATUS_PATH = (
    "/tmp/bootstrap.status.json"
    if platform.system() != "Windows"
    else "bootstrap.status.json"
)

BootstrapStatus = Literal["not_started", "in_progress", "error", "complete"]


def mark_bootstrap_ready() -> None:
    """Create the bootstrap ready marker file."""
    Path(BOOTSTRAP_READY_PATH).touch(exist_ok=True)


def is_bootstrap_ready() -> bool:
    """Check if the bootstrap ready marker file exists."""
    return os.path.exists(BOOTSTRAP_READY_PATH)


def _write_status(status: BootstrapStatus, error: str | None = None) -> None:
    """Write the current bootstrap status to a JSON file."""
    payload = {"status": status, "error": error}
    # atomic-ish write
    tmp = Path(BOOTSTRAP_STATUS_PATH).with_suffix(".tmp")
    tmp.write_text(json.dumps(payload), encoding="utf-8")
    tmp.replace(BOOTSTRAP_STATUS_PATH)


def _read_status() -> tuple[BootstrapStatus, str | None]:
    p = Path(BOOTSTRAP_STATUS_PATH)
    if not p.exists():
        return ("not_started", None)  # default (pre-ECM), but caller may override
    try:
        obj = json.loads(p.read_text(encoding="utf-8"))
        s = obj.get("status")
        e = obj.get("error")
        if s in {"not_started", "in_progress", "error", "complete"}:
            return (s, e if isinstance(e, str) else None)
    except Exception:
        pass
    # fallback if corrupt
    return ("not_started", None)


def get_bootstrap_status() -> BootstrapStatus:
    """Return the current bootstrap status."""
    return _read_status()[0]


def get_bootstrap_error() -> str | None:
    """Return the current bootstrap error message, if any."""
    return _read_status()[1]


def set_status_not_started_if_unset() -> None:
    """Set the bootstrap status to 'not_started' if it's not already set."""
    # Only set if we don't already have a status file
    if not Path(BOOTSTRAP_STATUS_PATH).exists():
        _write_status("not_started", None)


def set_status_in_progress() -> None:
    """Set the bootstrap status to 'in_progress'."""
    # clears previous error on subsequent runs
    _write_status("in_progress", None)


def set_status_error(msg: str) -> None:
    """Set the bootstrap status to 'error' with the provided message."""
    _write_status("error", msg)


def set_status_complete() -> None:
    """Set the bootstrap status to 'complete'."""
    _write_status("complete", None)

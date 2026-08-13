"""Bootstrap state management for tracking service initialization using Redis."""

from typing import Literal

BootstrapStatus = Literal["not_started", "in_progress", "complete", "error"]

_cache = None
_keys = None


def init_bootstrap_state(cache_instance, keys_instance) -> None:
    """Initialize state management with Redis Cache and Keys."""
    global _cache, _keys
    _cache = cache_instance
    _keys = keys_instance


def _get_marker_key() -> str:
    return _keys.ns("bootstrap", version=1).key("marker")


def _get_state_key() -> str:
    return _keys.ns("bootstrap", version=1).key("state")


async def is_bootstrap_ready() -> bool:
    """Check if bootstrap has completed successfully."""
    if not _cache or not _keys:
        return False
    # If the marker key exists and is true, we're ready
    res = await _cache.get_json(_get_marker_key())
    return bool(res)


async def mark_bootstrap_ready() -> None:
    """Mark bootstrap as successfully completed."""
    if _cache and _keys:
        await _cache.set_json(_get_marker_key(), True, ttl_s=86400 * 30)  # 30 days


async def mark_bootstrap_not_ready() -> None:
    """Clear the successful bootstrap marker."""
    if _cache and _keys:
        await _cache.delete(_get_marker_key())


async def get_bootstrap_status() -> dict:
    """Get current bootstrap status from Redis."""
    if not _cache or not _keys:
        return {"status": "not_started", "error": None}

    state = await _cache.get_json(_get_state_key())
    if not state:
        return {"status": "not_started", "error": None}
    return state


async def set_bootstrap_status(
    status: BootstrapStatus, error: str | None = None
) -> None:
    """Write bootstrap status to Redis."""
    if _cache and _keys:
        state = {"status": status, "error": error}
        await _cache.set_json(_get_state_key(), state, ttl_s=86400 * 30)  # 30 days


async def set_bootstrap_status_not_started_if_unset() -> None:
    """Set status to not_started if no state exists."""
    status = await get_bootstrap_status()
    if status.get("status") == "not_started":
        await set_bootstrap_status("not_started")


async def set_bootstrap_status_in_progress() -> None:
    """Mark bootstrap as in progress."""
    await set_bootstrap_status("in_progress")


async def set_bootstrap_status_complete() -> None:
    """Mark bootstrap as complete."""
    await set_bootstrap_status("complete")


async def set_bootstrap_status_error(error_msg: str) -> None:
    """Mark bootstrap as failed with error."""
    await set_bootstrap_status("error", error=error_msg)

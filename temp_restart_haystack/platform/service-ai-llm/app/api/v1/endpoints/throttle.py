"""Throttle status endpoint."""

import math

from fastapi import APIRouter, Request

router = APIRouter()


@router.get("/throttle/status")
async def throttle_status(request: Request):
    """Expose live throttle/controller status for operational diagnostics."""
    snapshot = request.app.state.throttle_controller.status_snapshot()
    current_cap = snapshot["current_cap"]
    baseline_cap = snapshot["baseline_cap"]
    cooldown_remaining = float(snapshot["cooldown_remaining_sec"])

    if current_cap == baseline_cap:
        state = "nominal"
    elif cooldown_remaining > 0:
        state = "degraded"
    else:
        state = "recovering"

    seconds_until_recovery = math.ceil(cooldown_remaining) if state == "degraded" else 0

    return {
        "state": state,
        "current_cap": current_cap,
        "baseline_cap": baseline_cap,
        "window_count": snapshot["window_count"],
        "upstream_429_total": snapshot["upstream_429_count"],
        "last_429_at": snapshot["last_429_at"],
        "seconds_until_recovery": seconds_until_recovery,
    }

"""Product setup API for PostgreSQL connection lifecycle."""

import asyncio
from typing import Any

from fastapi import APIRouter, Body, HTTPException

from app.core.container import get_container
from app.main_bootstrap import run_bootstrap_once
from app.managers.setup_coordinator import setup_coordinator
from app.models.postgres_setup import PostgresConfigRecord

router = APIRouter(prefix="/product-setup", tags=["PostgreSQL Setup"])


def _sanitize_config(config) -> dict[str, Any]:
    """Return connection details without the PostgreSQL password."""
    return {
        "host": config.host,
        "port": config.port,
        "user": config.user,
        "database": config.database,
    }


@router.get("/status")
async def product_setup_status() -> dict[str, Any]:
    """Return current PostgreSQL connection and bootstrap status."""
    pcm = get_container().postgres_connection_manager()
    state = await setup_coordinator.read_setup_state()
    cfg = pcm.config

    return {
        "postgres_connected": state.postgres_connected,
        "last_error": state.postgres_error,
        "host": cfg.host if cfg else None,
        "port": cfg.port if cfg else None,
        "database": cfg.database if cfg else None,
        "bootstrap_ready": state.bootstrap_ready,
        "bootstrap_status": state.bootstrap_status,
        "bootstrap_error": state.bootstrap_error,
    }


@router.get("/config")
async def product_setup_config_get() -> dict[str, Any]:
    """Return the stored PostgreSQL configuration without credentials."""
    pcm = get_container().postgres_connection_manager()
    try:
        config = await asyncio.to_thread(pcm.load_config_from_akv)
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail="Stored PostgreSQL configuration could not be loaded",
        ) from exc

    return {"source": "akv", "config": _sanitize_config(config)}


@router.post("/config/test")
async def product_setup_config_test(
    payload: PostgresConfigRecord = Body(...),  # noqa: B008
) -> dict[str, bool]:
    """Test PostgreSQL connection details with no persistence side effects."""
    pcm = get_container().postgres_connection_manager()
    ok = await pcm.test_connection(payload.config)
    if not ok:
        raise HTTPException(
            status_code=400,
            detail="Failed to connect with provided PostgreSQL config",
        )
    return {"ok": True}


@router.post("/config/apply")
async def product_setup_config_apply(
    payload: PostgresConfigRecord = Body(...),  # noqa: B008
) -> dict[str, Any]:
    """Apply and persist PostgreSQL config, then run bootstrap."""
    started = await setup_coordinator.apply_config_and_run_bootstrap(
        payload,
        run_bootstrap_once,
    )
    return {"ok": True, "bootstrap_triggered": started}

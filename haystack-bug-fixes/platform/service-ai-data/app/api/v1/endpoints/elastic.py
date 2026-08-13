# app/api/v1/endpoints/elastic.py
"""Product setup API for managing the Elasticsearch connection lifecycle."""

import asyncio
import re
from typing import Any

from fastapi import APIRouter, Body, HTTPException
from library_ai_logging.logging_config import setup_logging

from app.core.bootstrap_state import (
    get_bootstrap_error,
    get_bootstrap_status,
    mark_bootstrap_not_ready,
)
from app.core.locks import BootstrapLockNotAcquired, RedisBootstrapLock
from app.managers.elastic_connection_manager import ecm
from app.managers.startup_manager import StartupManager, get_resource_root_dir
from app.models.elastic_connection import ElasticConfigRecord
from app.runtime.bootstrap import bootstrap  # ensure bootstrap singleton is exported
from app.runtime.redis_runtime import get_lock_manager
from app.services.elastic_service import ElasticService

logger = setup_logging()
router = APIRouter()
_CONFIG_APPLY_LOCK = asyncio.Lock()


async def _is_bootstrap_actively_running() -> bool:
    """Return True if bootstrap appears active locally or cluster-wide."""
    if bootstrap.is_running():
        return True
    if await get_bootstrap_status() == "in_progress":
        return True

    # Probe distributed bootstrap lock without waiting.
    handle = await get_lock_manager().acquire("bootstrap_run", ttl_s=5, blocking=False)
    if handle is None:
        return True
    await handle.release()
    return False


def _sanitize_config(cfg) -> dict[str, Any]:
    """Return a password-free view of the config suitable for APIs."""
    return {
        "hosts": cfg.hosts,
        "basic_user": cfg.basic_user,
        "ca_certs": cfg.ca_certs,
        "verify_certs": cfg.verify_certs,
        "request_timeout": cfg.request_timeout,
    }


@router.get("/status")
async def product_setup_status() -> dict[str, Any]:
    """Return current product-setup status."""
    cfg = ecm.config
    status_str = await get_bootstrap_status()

    egress_ip: str | None
    try:
        egress_ip = await ecm.get_secret_text_cached(
            "platform-aks-egress-ip", use_cache=True
        )
    except Exception as e:
        logger.warning("AKV read failed for platform-aks-egress-ip: %s", e)
        egress_ip = None

    on_prem: bool = True
    try:
        es_url = await ecm.get_secret_text_cached("es-url", use_cache=True)
        # Check if the URL ends with .local (with optional port)
        if es_url and re.search(r"\.local(?::\d+)?$", es_url):
            on_prem = False
    except Exception as e:
        logger.warning("AKV read failed for es-url: %s", e)

    payload = {
        "elastic_connected": ecm.is_ready(),
        "on_prem": on_prem,
        "has_config": cfg is not None,
        "hosts": cfg.hosts if cfg else [],
        "bootstrap_status": status_str,
        "bootstrap_error": await get_bootstrap_error(),
        # NEW field exposed to the UI:
        "egress_ip": egress_ip,
    }
    logger.debug(f"Product-setup status: {payload}")
    return payload


@router.get("/config")
async def product_setup_config_get() -> dict[str, Any]:
    """Return the current configuration."""
    try:
        loaded = await ecm.load_record_from_akv_cached(use_cache=True)
    except Exception as e:
        logger.error(f"Failed to load config from AKV: {e}")
        loaded = None

    if loaded is not None:
        record, version = loaded
        cfg = record.config
        return {
            "source": "akv",
            "secret_version": version,
            "admin_email": str(record.admin_email),
            "config": _sanitize_config(cfg),
        }

    # Fall back to runtime/applied config
    cfg = ecm.config
    if cfg is not None:
        return {
            "source": "runtime",
            "admin_email": None,
            "config": _sanitize_config(cfg),
        }

    raise HTTPException(status_code=404, detail="No configuration available")


@router.post("/config/test")
async def product_setup_config_test(
    payload: ElasticConfigRecord = Body(...),  # noqa: B008
) -> dict[str, bool]:
    """Test the provided connection details with no side effects."""
    # Only the connection info is tested; admin_email is irrelevant here.
    cfg = payload.config
    try:
        result = await ecm.test_connection(cfg)
        if not result.get("ok"):
            logger.info("Config test failed (ping returned false).")
            raise HTTPException(
                status_code=400, detail="Ping failed for provided config"
            )
        logger.info("Config test succeeded.")
        return {"ok": True}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unhandled error testing config: {e}")
        raise HTTPException(
            status_code=400, detail="Invalid Elasticsearch configuration"
        ) from e


@router.post("/config/apply")
async def product_setup_config_apply(
    payload: ElasticConfigRecord = Body(...),  # noqa: B008
) -> dict[str, Any]:
    """Apply and persist the provided connection details, then run bootstrap."""
    try:
        async with RedisBootstrapLock(
            "config_apply", ttl_s=120, heartbeat_interval_s=15, wait_s=0
        ), _CONFIG_APPLY_LOCK:
            if await _is_bootstrap_actively_running():
                raise HTTPException(
                    status_code=409,
                    detail="Cannot change configuration while bootstrap is running",
                )

            # 1) Validate + atomic swap via ECM
            try:
                await ecm.apply_connection(payload.config)
                logger.info("ECM applied new Elasticsearch connection successfully.")
            except Exception as e:
                logger.warning(f"ECM apply_connection failed: {e}")
                raise HTTPException(
                    status_code=400, detail="Failed to connect with provided config"
                ) from e

            # 2) Persist the full record to AKV (required)
            try:
                await ecm.save_record_to_akv_async(payload)
                logger.info("Elasticsearch configuration record persisted to AKV.")
            except Exception as e:
                logger.error(f"Failed to persist configuration record to AKV: {e}")
                raise HTTPException(
                    status_code=500,
                    detail="Failed to persist Elasticsearch configuration",
                ) from e

            # 3) Trigger bootstrap asynchronously
            try:
                await mark_bootstrap_not_ready()
                resources_root = get_resource_root_dir()
                started = await bootstrap.trigger(
                    lambda: StartupManager(ElasticService(ecm.client), resources_root)
                )
                if not started:
                    raise HTTPException(
                        status_code=409,
                        detail="Cannot change configuration while bootstrap is running",
                    )
                logger.info("Bootstrap trigger issued after config apply.")
            except HTTPException:
                raise
            except Exception as e:
                logger.error(f"Bootstrap trigger failed: {e}")
                raise HTTPException(
                    status_code=500,
                    detail="Bootstrap trigger failed after applying config",
                ) from e
    except BootstrapLockNotAcquired as e:
        logger.warning("Concurrent config apply rejected: %s", e)
        raise HTTPException(
            status_code=409,
            detail="Another configuration update is already in progress",
        ) from e

    return {"ok": True, "bootstrap_triggered": started}

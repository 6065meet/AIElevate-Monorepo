# app/api/v1/endpoints/elastic.py
"""Product setup API for managing the Elasticsearch connection lifecycle."""

import re
from typing import Any

from fastapi import APIRouter, Body, HTTPException
from library_ai_logging.logging_config import setup_logging

from app.core.bootstrap_state import (
    BOOTSTRAP_LOCK_PATH,
    get_bootstrap_error,
    get_bootstrap_status,
    is_bootstrap_ready,
)
from app.core.config import settings
from app.core.locks import AsyncFileLock
from app.managers.elastic_connection_manager import ecm
from app.managers.startup_manager import StartupManager, get_resource_root_dir
from app.models.elastic_connection import ElasticConfigRecord
from app.runtime.bootstrap import bootstrap  # ensure bootstrap singleton is exported
from app.services.elastic_service import ElasticService

logger = setup_logging("service-ai-data")
router = APIRouter()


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
    status_str = get_bootstrap_status()

    egress_ip: str | None
    try:
        egress_ip = ecm.get_secret_text("platform-aks-egress-ip", use_cache=True)
    except Exception as e:
        logger.warning("AKV read failed for platform-aks-egress-ip: %s", e)
        egress_ip = None

    on_prem: bool = True
    try:
        es_url = ecm.get_secret_text("es-url", use_cache=True)
        # Check if the URL ends with .local (with optional port)
        if es_url and re.search(r'\.local(?::\d+)?$', es_url):
            on_prem = False
    except Exception as e:
        logger.warning("AKV read failed for es-url: %s", e)

    payload = {
        "elastic_connected": ecm.is_ready(),
        "on_prem": on_prem,
        "has_config": cfg is not None,
        "hosts": cfg.hosts if cfg else [],
        "bootstrap_status": status_str,
        "bootstrap_error": get_bootstrap_error(),
        # NEW field exposed to the UI:
        "egress_ip": egress_ip,
    }
    logger.debug(f"Product-setup status: {payload}")
    return payload


@router.get("/config")
async def product_setup_config_get() -> dict[str, Any]:
    """Return the current configuration.

    Preference order:
    1) Local hardcoded values (when USE_LOCAL_CONFIG=true)
    2) The persisted AKV record (includes admin_email + secret_version), sanitized.
    3) The currently applied runtime config from ECM (no admin_email), sanitized.

    If none exists, return 404.
    """
    # Return local hardcoded values for development
    if settings.USE_LOCAL_CONFIG:
        return {
            "source": "local",
            "admin_email": settings.LOCAL_ADMIN_EMAIL,
            "config": {
                "hosts": [settings.ELASTICSEARCH_HOST],
                "basic_user": settings.ELASTICSEARCH_USER,
                "ca_certs": "",
                "verify_certs": False,
                "request_timeout": 30.0,
            },
        }

    # Prefer AKV (has admin_email and version)
    try:
        loaded = ecm.load_record_from_akv(use_cache=True)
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
) -> dict[str, bool]:
    """Apply and persist the provided connection details, then run bootstrap."""
    # 1) Validate + atomic swap via ECM
    try:
        await ecm.apply_connection(payload.config)
        logger.info("ECM applied new Elasticsearch connection successfully.")
    except Exception as e:
        logger.warning(f"ECM apply_connection failed: {e}")
        raise HTTPException(
            status_code=400, detail="Failed to connect with provided config"
        ) from e

    # 2) Persist the full record to AKV (best-effort)
    try:
        ecm.save_record_to_akv(payload)
        logger.info("Elasticsearch configuration record persisted to AKV.")
    except Exception as e:
        logger.error(f"Failed to persist configuration record to AKV: {e}")

    # 3) Run bootstrap exactly once cluster-wide, then mark ready
    try:
        async with AsyncFileLock(BOOTSTRAP_LOCK_PATH):
            if not is_bootstrap_ready():
                resources_root = get_resource_root_dir()
                await bootstrap.run(
                    lambda: StartupManager(ElasticService(ecm.client), resources_root)
                )
                logger.info("Bootstrap completed after config apply.")
    except Exception as e:
        logger.error(f"Bootstrap trigger failed: {e}")
        raise HTTPException(
            status_code=500, detail="Bootstrap failed after applying config"
        ) from e

    return {"ok": True}

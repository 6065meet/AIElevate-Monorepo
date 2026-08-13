# app/api/v1/endpoints/elastic.py
"""Product setup API for managing the Elasticsearch connection lifecycle."""

import re
from typing import Any

from fastapi import APIRouter, Body, HTTPException
from library_ai_logging.logging_config import setup_logging

from app.managers.elastic_connection_manager import ecm
from app.managers.setup_coordinator import setup_coordinator
from app.models.elastic_connection import ElasticConfigRecord

logger = setup_logging()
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
    cluster_state = await setup_coordinator.read_cluster_setup_state()
    status_str = cluster_state.bootstrap_status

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
        "bootstrap_error": cluster_state.bootstrap_error,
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
    started = await setup_coordinator.apply_config_and_schedule_bootstrap(payload)

    return {"ok": True, "bootstrap_triggered": started}

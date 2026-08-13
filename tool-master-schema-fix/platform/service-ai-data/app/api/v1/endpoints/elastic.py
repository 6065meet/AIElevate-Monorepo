# app/api/v1/endpoints/elastic.py
"""Product setup API for managing the Elasticsearch connection lifecycle."""

from typing import Any

from fastapi import APIRouter, Body, HTTPException
from library_ai_logging.logging_config import setup_logging
from pydantic import EmailStr, TypeAdapter, ValidationError

from app.managers.elastic_connection_manager import ecm
from app.managers.setup_coordinator import setup_coordinator
from app.models.elastic_connection import ElasticConfigRecord

logger = setup_logging()
router = APIRouter()


def _sanitize_config(cfg) -> dict[str, Any]:
    """Return a password-free view of the config suitable for APIs."""
    return {
        "host": cfg.host,
        "basic_user": cfg.basic_user,
        "ca_certs": cfg.ca_certs,
        "verify_certs": cfg.verify_certs,
        "request_timeout": cfg.request_timeout,
    }


def _config_error_payload(code_error: str, detail: str) -> dict[str, str]:
    """Build a structured error payload for product-setup config errors."""
    return {"code_error": code_error, "detail": detail}


def _stored_config_error_payload(
    exc: ValidationError | None = None,
) -> dict[str, str]:
    """Return a UI-friendly structured payload for invalid stored config."""
    if exc is None:
        return _config_error_payload(
            code_error="config_incomplete",
            detail="Stored Elasticsearch configuration is incomplete.",
        )

    for error in exc.errors():
        location = tuple(str(part) for part in error.get("loc", ()))
        if "admin_email" in location:
            return _config_error_payload(
                code_error="invalid_admin_email",
                detail="Invalid es-admin-email.",
            )

        message = str(error.get("msg", "")).lower()
        if "email" in message:
            return _config_error_payload(
                code_error="invalid_admin_email",
                detail="Invalid es-admin-email.",
            )

    return _config_error_payload(
        code_error="invalid_config",
        detail="Stored Elasticsearch configuration is invalid.",
    )


async def _trace_runtime_config_gap(cfg: Any | None) -> None:
    """Log why runtime ES config is absent without changing API behavior."""
    if cfg is not None:
        return

    try:
        loaded = await ecm.load_record_from_akv_cached()
    except Exception as e:
        logger.warning("AKV config probe failed while runtime config was empty: %s", e)
        return

    if loaded is None:
        logger.info(
            "Runtime ES config is empty and AKV probe found no usable ES config."
        )
        return

    if not isinstance(loaded, tuple) or len(loaded) != 2:
        logger.warning(
            "AKV config probe returned an unexpected payload while runtime "
            "config was empty.",
            metadata={"loaded_type": type(loaded).__name__},
        )
        return

    record, version = loaded
    logger.warning(
        "Runtime ES config is empty but AKV returned a usable config.",
        metadata={
            "akv_config_version": version,
            "akv_config_host": record.config.host,
        },
    )


async def _get_egress_ip() -> str | None:
    """Best-effort lookup for product-setup egress IP."""
    try:
        return await ecm.get_secret_text_cached("platform-aks-egress-ip")
    except Exception as e:
        logger.warning("AKV read failed for platform-aks-egress-ip: %s", e)
        return None


@router.get("/status")
async def product_setup_status() -> dict[str, Any]:
    """Return current product-setup status."""
    cfg = ecm.config
    await _trace_runtime_config_gap(cfg)

    cluster_state = await setup_coordinator.read_cluster_setup_state()
    (
        bootstrap_status,
        bootstrap_error,
    ) = await setup_coordinator.get_bootstrap_status_for_reporting(cluster_state)
    egress_ip = await _get_egress_ip()

    payload = {
        "elastic_connected": ecm.is_ready(),
        "has_config": cfg is not None,
        "hosts": [],
        "bootstrap_status": bootstrap_status,
        "bootstrap_error": bootstrap_error,
        "elastic_reconnect_error": cluster_state.elastic_error,
        "egress_ip": egress_ip,
    }
    logger.debug(f"Product-setup status: {payload}")
    return payload


@router.get("/config")
async def product_setup_config_get() -> dict[str, Any]:
    """Return the current configuration."""
    try:
        loaded = await ecm.load_record_from_akv_cached()
    except ValidationError as exc:
        logger.warning("Stored ES config validation failed while loading: %s", exc)
        raise HTTPException(
            status_code=400,
            detail=_stored_config_error_payload(exc),
        ) from exc
    except Exception as e:
        logger.error(f"Failed to load config from AKV: {e}")
        raise HTTPException(
            status_code=400,
            detail=_config_error_payload(
                code_error="config_load_failed",
                detail="Stored Elasticsearch configuration could not be loaded.",
            ),
        ) from e

    if loaded is None:
        raise HTTPException(
            status_code=400,
            detail=_stored_config_error_payload(),
        )

    record, _version = loaded

    try:
        validated_admin_email = TypeAdapter(EmailStr | None).validate_python(
            record.admin_email
        )
    except ValidationError as exc:
        logger.warning("Stored ES config validation failed while rendering: %s", exc)
        raise HTTPException(
            status_code=400,
            detail=_stored_config_error_payload(exc),
        ) from exc

    cfg = record.config
    return {
        "source": "akv",
        "admin_email": str(validated_admin_email) if validated_admin_email else "",
        "config": _sanitize_config(cfg),
    }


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
            status = result.get("status")
            reason = result.get("reason") or "unknown error"
            detail = "Ping failed for provided config"
            detail += (
                f" (HTTP {status}: {reason})" if status is not None else f" ({reason})"
            )
            logger.info("Config test failed: %s", detail)
            raise HTTPException(status_code=400, detail=detail)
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

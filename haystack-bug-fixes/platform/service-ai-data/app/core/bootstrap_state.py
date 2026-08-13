"""Redis-backed utility functions for managing startup state."""

from __future__ import annotations

import json
from typing import Literal

from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.runtime.redis_runtime import get_key_builder, get_redis_client

logger = setup_logging()

BootstrapStatus = Literal["not_started", "in_progress", "error", "complete"]


def _key(*parts: str) -> str:
    return get_key_builder().join("startup", *parts)


def _build_epoch() -> str:
    raw = settings.AILEVATE_CUSTOMER_BUILD_ID.strip()
    if not raw:
        return "unknown-build"
    return "".join(ch if ch.isalnum() or ch in {"-", "_", "."} else "-" for ch in raw)


def _decode(value: object | None) -> str | None:
    if value is None:
        return None
    if isinstance(value, bytes):
        return value.decode("utf-8")
    if isinstance(value, str):
        return value
    return str(value)


def _status_payload(status: str, error: str | None = None) -> str:
    return json.dumps({"status": status, "error": error})


def _bootstrap_ready_key() -> str:
    return _key("bootstrap", _build_epoch(), "ready")


def _bootstrap_status_key() -> str:
    return _key("bootstrap", _build_epoch(), "status")


def _elastic_ready_key() -> str:
    return _key("elastic", _build_epoch(), "ready")


def _elastic_status_key() -> str:
    return _key("elastic", _build_epoch(), "status")


# === BOOTSTRAP HELPERS =====================================================


async def mark_bootstrap_ready() -> None:
    """Set the bootstrap ready marker key."""
    await get_redis_client().set(_bootstrap_ready_key(), "1")


async def mark_bootstrap_not_ready() -> None:
    """Remove the bootstrap ready marker key."""
    await get_redis_client().delete(_bootstrap_ready_key())


async def is_bootstrap_ready() -> bool:
    """Check if the bootstrap ready marker key exists."""
    try:
        return bool(await get_redis_client().exists(_bootstrap_ready_key()))
    except Exception as exc:
        logger.error("Failed to read bootstrap ready state from Redis: %s", exc)
        return False


async def _write_status(status: BootstrapStatus, error: str | None = None) -> None:
    """Write the current bootstrap status to Redis."""
    await get_redis_client().set(
        _bootstrap_status_key(), _status_payload(status, error)
    )


async def _read_status() -> tuple[BootstrapStatus, str | None]:
    try:
        raw = await get_redis_client().get(_bootstrap_status_key())
        if raw is None:
            return ("not_started", None)
        obj = json.loads(_decode(raw) or "{}")
        s = obj.get("status")
        e = obj.get("error")
        if s in {"not_started", "in_progress", "error", "complete"}:
            return (s, e if isinstance(e, str) else None)
    except Exception as exc:
        logger.error("Failed to read bootstrap status from Redis: %s", exc)
    return ("not_started", None)


async def get_bootstrap_status() -> BootstrapStatus:
    """Return the current bootstrap status."""
    return (await _read_status())[0]


async def get_bootstrap_error() -> str | None:
    """Return the current bootstrap error message, if any."""
    return (await _read_status())[1]


async def set_status_not_started_if_unset() -> None:
    """Set the bootstrap status to 'not_started' if it's not already set."""
    await get_redis_client().set(
        _bootstrap_status_key(), _status_payload("not_started", None), nx=True
    )


async def set_status_not_started() -> None:
    """Set the bootstrap status to 'not_started', overwriting any prior state."""
    await _write_status("not_started", None)


async def set_status_in_progress() -> None:
    """Set the bootstrap status to 'in_progress'."""
    await _write_status("in_progress", None)


async def set_status_error(msg: str) -> None:
    """Set the bootstrap status to 'error' with the provided message."""
    await _write_status("error", msg)


async def set_status_complete() -> None:
    """Set the bootstrap status to 'complete'."""
    await _write_status("complete", None)


# === ELASTIC CONNECTION STATE (CLUSTER-SCOPED) =============================

ElasticStatus = Literal["not_started", "in_progress", "error", "complete"]


async def mark_elastic_ready() -> None:
    """Set the elastic ready marker key (cluster-wide)."""
    await get_redis_client().set(_elastic_ready_key(), "1")


async def is_elastic_ready() -> bool:
    """Check if the elastic ready marker key exists (cluster-wide)."""
    try:
        return bool(await get_redis_client().exists(_elastic_ready_key()))
    except Exception as exc:
        logger.error("Failed to read elastic ready state from Redis: %s", exc)
        return False


async def _write_elastic_status(
    status: ElasticStatus, error: str | None = None
) -> None:
    """Write the current elastic connection status to Redis."""
    await get_redis_client().set(_elastic_status_key(), _status_payload(status, error))


async def _read_elastic_status() -> tuple[ElasticStatus, str | None]:
    try:
        raw = await get_redis_client().get(_elastic_status_key())
        if raw is None:
            return ("not_started", None)
        obj = json.loads(_decode(raw) or "{}")
        s = obj.get("status")
        e = obj.get("error")
        if s in {"not_started", "in_progress", "error", "complete"}:
            return (s, e if isinstance(e, str) else None)
    except Exception as exc:
        logger.error("Failed to read elastic status from Redis: %s", exc)
    return ("not_started", None)


async def get_elastic_status() -> ElasticStatus:
    """Return the current elastic connection status."""
    return (await _read_elastic_status())[0]


async def get_elastic_error() -> str | None:
    """Return the current elastic connection error, if any."""
    return (await _read_elastic_status())[1]


async def set_elastic_status_not_started_if_unset() -> None:
    """Set the elastic status to 'not_started' if it's not already set."""
    await get_redis_client().set(
        _elastic_status_key(), _status_payload("not_started", None), nx=True
    )


async def set_elastic_status_in_progress() -> None:
    """Set the elastic status to 'in_progress'."""
    await _write_elastic_status("in_progress", None)


async def set_elastic_status_error(msg: str) -> None:
    """Set the elastic status to 'error' with the provided message."""
    await _write_elastic_status("error", msg)


async def set_elastic_status_complete() -> None:
    """Set the elastic status to 'complete'."""
    await _write_elastic_status("complete", None)

"""Shared Athena client bundles for the service process lifecycle."""

from __future__ import annotations

import asyncio

from library_ai_logging.logging_config import setup_logging

from app.utils.athena_client_factory import AthenaClientBundle, AthenaClientFactory

logger = setup_logging()

_initialized = False
_factory: AthenaClientFactory | None = None
_bundles: dict[str, AthenaClientBundle] = {}
_locks: dict[str, asyncio.Lock] = {}


async def init_athena_client_runtime() -> None:
    """Initialize the shared Athena bundle runtime once per process."""
    global _initialized, _factory
    if _initialized:
        return
    _factory = AthenaClientFactory()
    _initialized = True
    logger.info("Athena client runtime initialized")


async def get_athena_client_bundle(connection_id: str) -> AthenaClientBundle:
    """Return a shared Athena client bundle for the connection."""
    if not _initialized or _factory is None:
        raise RuntimeError(
            "Athena client runtime not initialized - call "
            "init_athena_client_runtime() at startup"
        )

    normalized_connection_id = connection_id.strip()
    if not normalized_connection_id:
        raise ValueError("connection_id is required")

    bundle = _bundles.get(normalized_connection_id)
    if bundle is not None:
        return bundle

    lock = _locks.setdefault(normalized_connection_id, asyncio.Lock())
    async with lock:
        bundle = _bundles.get(normalized_connection_id)
        if bundle is not None:
            return bundle
        bundle = await _factory.create(normalized_connection_id)
        _bundles[normalized_connection_id] = bundle
        logger.info(
            "Athena client bundle initialized for connection_id=%s",
            normalized_connection_id,
        )
        return bundle


async def close_athena_client_runtime() -> None:
    """Close all shared Athena bundles and clear runtime state."""
    global _initialized, _factory

    bundles = list(_bundles.values())
    _bundles.clear()
    _locks.clear()
    _factory = None
    _initialized = False

    for bundle in bundles:
        try:
            await bundle.close()
        except Exception:
            logger.warning(
                "Failed to close Athena client bundle for connection_id=%s",
                getattr(bundle, "connection_id", None),
                exc_info=True,
            )

    if bundles:
        logger.info("Athena client runtime closed %s bundle(s)", len(bundles))

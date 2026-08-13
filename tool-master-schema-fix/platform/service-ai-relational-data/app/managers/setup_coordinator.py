"""Coordinates PostgreSQL setup and bootstrap flows."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass

from fastapi import HTTPException
from library_ai_logging.logging_config import setup_logging

from app.core.bootstrap_state import (
    get_bootstrap_status,
    is_bootstrap_ready,
    mark_bootstrap_not_ready,
    mark_bootstrap_ready,
    set_bootstrap_status_error,
)
from app.core.container import get_container
from app.core.locks import BootstrapLockNotAcquired, RedisBootstrapLock
from app.models.postgres_setup import PostgresConfigRecord

logger = setup_logging("service-ai-relational-data")


@dataclass(frozen=True)
class RelationalSetupState:
    """Read model for PostgreSQL setup and bootstrap state."""

    postgres_connected: bool
    postgres_error: str | None
    bootstrap_ready: bool
    bootstrap_status: str
    bootstrap_error: str | None


class SetupCoordinator:
    """Coordinates config application, persistence, and bootstrap reruns."""

    def __init__(self) -> None:
        """Initialize in-process setup serialization."""
        self._config_apply_lock = asyncio.Lock()

    async def read_setup_state(self) -> RelationalSetupState:
        """Return the current PostgreSQL setup/bootstrap state."""
        pcm = get_container().postgres_connection_manager()
        bootstrap_status = await get_bootstrap_status()
        return RelationalSetupState(
            postgres_connected=pcm.is_ready(),
            postgres_error=pcm.last_error,
            bootstrap_ready=await is_bootstrap_ready(),
            bootstrap_status=bootstrap_status.get("status", "not_started"),
            bootstrap_error=bootstrap_status.get("error"),
        )

    async def apply_config_and_run_bootstrap(
        self,
        payload: PostgresConfigRecord,
        bootstrap_runner,
    ) -> bool:
        """Apply PostgreSQL config, persist it to AKV, and rerun bootstrap."""
        try:
            async with (
                RedisBootstrapLock("config_apply", ttl_s=120, wait_s=0),
                self._config_apply_lock,
                RedisBootstrapLock("bootstrap_run", ttl_s=300, wait_s=0),
            ):
                pcm = get_container().postgres_connection_manager()
                was_ready_before_apply = await is_bootstrap_ready()

                try:
                    await mark_bootstrap_not_ready()
                except Exception as exc:
                    logger.error("Failed to prepare bootstrap gating: %s", exc)
                    raise HTTPException(
                        status_code=500,
                        detail="Failed to prepare bootstrap gating",
                    ) from exc

                try:
                    await pcm.apply_connection(payload.config)
                except Exception as exc:
                    if was_ready_before_apply:
                        try:
                            await mark_bootstrap_ready()
                        except Exception as restore_exc:
                            logger.error(
                                "Failed to restore bootstrap marker after connection "
                                "apply failure: %s",
                                restore_exc,
                            )
                    logger.warning("PostgreSQL apply_connection failed: %s", exc)
                    raise HTTPException(
                        status_code=400,
                        detail="Failed to connect with provided PostgreSQL config",
                    ) from exc

                try:
                    await pcm.save_record_to_akv_async(payload)
                except Exception as exc:
                    logger.error("Failed to persist PostgreSQL config to AKV: %s", exc)
                    raise HTTPException(
                        status_code=500,
                        detail="Failed to persist PostgreSQL configuration",
                    ) from exc

                try:
                    await bootstrap_runner()
                    return True
                except HTTPException:
                    raise
                except Exception as exc:
                    error_msg = f"{type(exc).__name__}: {exc}"
                    await set_bootstrap_status_error(error_msg)
                    logger.error(
                        "Bootstrap failed after PostgreSQL config apply: %s", exc
                    )
                    raise HTTPException(
                        status_code=500,
                        detail="Bootstrap failed after applying PostgreSQL config",
                    ) from exc
        except BootstrapLockNotAcquired as exc:
            logger.warning("Concurrent PostgreSQL config apply rejected: %s", exc)
            raise HTTPException(
                status_code=409,
                detail="Another configuration update is already in progress",
            ) from exc


setup_coordinator = SetupCoordinator()

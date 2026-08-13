"""Centralized setup/bootstrap orchestration for service-ai-data."""

from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass

from fastapi import HTTPException
from library_ai_logging.logging_config import setup_logging

from app.core.bootstrap_state import (
    get_bootstrap_error,
    get_bootstrap_status,
    get_elastic_error,
    get_elastic_status,
    is_bootstrap_ready,
    is_elastic_ready,
    mark_bootstrap_not_ready,
    mark_bootstrap_ready,
)
from app.core.locks import BootstrapLockNotAcquired, RedisBootstrapLock
from app.managers.elastic_connection_manager import ecm
from app.managers.startup_manager import StartupManager, get_resource_root_dir
from app.models.elastic_connection import ElasticConfigRecord
from app.runtime.bootstrap import bootstrap
from app.runtime.redis_runtime import get_redis_client
from app.services.elastic_service import ElasticService

logger = setup_logging()


@dataclass(frozen=True)
class ClusterSetupState:
    """Read model for cluster setup/bootstrapping state."""

    elastic_ready: bool
    elastic_status: str
    elastic_error: str | None
    bootstrap_ready: bool
    bootstrap_status: str
    bootstrap_error: str | None
    stale: bool = False
    cached_at_epoch_s: float | None = None


class SetupCoordinator:
    """Coordinates setup and bootstrap flows across API + startup paths."""

    def __init__(self) -> None:
        """Initialize in-process locks and last-known cluster state cache."""
        self._config_apply_lock = asyncio.Lock()
        self._cache_lock = asyncio.Lock()
        self._last_known_state: ClusterSetupState | None = None

    async def _cache_state(self, state: ClusterSetupState) -> None:
        async with self._cache_lock:
            self._last_known_state = state

    async def _get_cached_state(self) -> ClusterSetupState | None:
        async with self._cache_lock:
            return self._last_known_state

    async def read_cluster_setup_state(self) -> ClusterSetupState:
        """Return setup state, using last-known snapshot if Redis is unavailable."""
        try:
            await get_redis_client().ping()
            state = ClusterSetupState(
                elastic_ready=await is_elastic_ready(),
                elastic_status=await get_elastic_status(),
                elastic_error=await get_elastic_error(),
                bootstrap_ready=await is_bootstrap_ready(),
                bootstrap_status=await get_bootstrap_status(),
                bootstrap_error=await get_bootstrap_error(),
                stale=False,
                cached_at_epoch_s=time.time(),
            )
            await self._cache_state(state)
            return state
        except Exception as exc:
            logger.warning(
                "Redis unavailable while reading setup state; serving last-known "
                "state: %s",
                exc,
            )
            cached = await self._get_cached_state()
            if cached is not None:
                return ClusterSetupState(
                    elastic_ready=cached.elastic_ready,
                    elastic_status=cached.elastic_status,
                    elastic_error=cached.elastic_error,
                    bootstrap_ready=cached.bootstrap_ready,
                    bootstrap_status=cached.bootstrap_status,
                    bootstrap_error=cached.bootstrap_error,
                    stale=True,
                    cached_at_epoch_s=cached.cached_at_epoch_s,
                )
            return ClusterSetupState(
                elastic_ready=False,
                elastic_status="not_started",
                elastic_error=None,
                bootstrap_ready=False,
                bootstrap_status="not_started",
                bootstrap_error=None,
                stale=True,
                cached_at_epoch_s=None,
            )

    async def ensure_bootstrap_started_if_needed(self, startup_manager_factory) -> bool:
        """Start bootstrap if the current rollout epoch is not already ready."""
        if await is_bootstrap_ready():
            logger.info(
                "Startup bootstrap skipped: current rollout epoch is already ready.",
                metadata={
                    "bootstrap_decision": "skip",
                    "reason": "already_ready_for_epoch",
                },
            )
            return False

        # Do not pre-probe lock ownership. Probe+release introduces
        # contention races across workers/pods and can cause all contenders
        # to observe "held elsewhere" without actually starting bootstrap.
        started = await bootstrap.trigger_lock_confirmed(startup_manager_factory)
        if started:
            logger.info(
                "Startup bootstrap trigger accepted for this pod.",
                metadata={
                    "bootstrap_decision": "start",
                    "reason": "eligible_and_lock_confirmed",
                },
            )
        else:
            logger.info(
                "Startup bootstrap skipped after trigger attempt: lock not confirmed.",
                metadata={
                    "bootstrap_decision": "skip",
                    "reason": "lock_not_confirmed",
                },
            )
        return started

    def build_startup_manager(self) -> StartupManager:
        """Build a StartupManager bound to the current ECM client."""
        resources_root = get_resource_root_dir()
        return StartupManager(ElasticService(ecm.client), resources_root)

    async def apply_config_and_schedule_bootstrap(
        self, payload: ElasticConfigRecord
    ) -> bool:
        """Apply config, persist to AKV, and schedule bootstrap run."""
        try:
            async with RedisBootstrapLock(
                "config_apply", ttl_s=120, heartbeat_interval_s=15, wait_s=0
            ), self._config_apply_lock, RedisBootstrapLock("bootstrap_run", wait_s=0):
                was_ready_before_apply = await is_bootstrap_ready()

                try:
                    await mark_bootstrap_not_ready()
                except Exception as exc:
                    logger.error(
                        "Failed to mark bootstrap as not ready: %s",
                        exc,
                        metadata={"phase": "config_apply"},
                    )
                    raise HTTPException(
                        status_code=500,
                        detail="Failed to prepare bootstrap gating",
                    ) from exc

                try:
                    await ecm.apply_connection(payload.config)
                    logger.info(
                        "ECM applied new Elasticsearch connection successfully."
                    )
                except Exception as exc:
                    if was_ready_before_apply:
                        try:
                            await mark_bootstrap_ready()
                        except Exception as restore_exc:
                            logger.error(
                                "Failed to restore bootstrap ready marker after "
                                "connection apply failure: %s",
                                restore_exc,
                                metadata={"phase": "config_apply"},
                            )
                    logger.warning("ECM apply_connection failed: %s", exc)
                    raise HTTPException(
                        status_code=400,
                        detail="Failed to connect with provided config",
                    ) from exc

                try:
                    await ecm.save_record_to_akv_async(payload)
                    logger.info("Elasticsearch configuration record persisted to AKV.")
                except Exception as exc:
                    logger.error(
                        "Failed to persist configuration record to AKV: %s",
                        exc,
                        metadata={"phase": "config_apply"},
                    )
                    raise HTTPException(
                        status_code=500,
                        detail="Failed to persist Elasticsearch configuration",
                    ) from exc

                try:
                    sm = self.build_startup_manager()
                    await sm.run()
                    logger.info("Bootstrap trigger issued after config apply.")
                    return True
                except HTTPException:
                    raise
                except Exception as exc:
                    logger.error(
                        "Bootstrap trigger failed: %s",
                        exc,
                        metadata={"phase": "config_apply"},
                    )
                    raise HTTPException(
                        status_code=500,
                        detail="Bootstrap trigger failed after applying config",
                    ) from exc
        except BootstrapLockNotAcquired as exc:
            logger.warning(
                "Concurrent config apply rejected: %s",
                exc,
                metadata={"phase": "config_apply"},
            )
            raise HTTPException(
                status_code=409,
                detail="Another configuration update is already in progress",
            ) from exc


setup_coordinator = SetupCoordinator()

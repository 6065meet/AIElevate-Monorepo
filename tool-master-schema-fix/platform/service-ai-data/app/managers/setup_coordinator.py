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
from app.managers.reindex_manager import ReindexManager
from app.managers.startup_manager import StartupManager, get_resource_root_dir
from app.models.elastic_connection import ElasticConfigRecord
from app.runtime.bootstrap import bootstrap
from app.runtime.redis_runtime import get_redis_client
from app.services.elastic_service import ElasticService

logger = setup_logging()

_BOOTSTRAP_RETRY_INTERVAL_S = 30.0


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

    # Indices that were once created but are no longer part of the platform.
    # Listing one here drops it on the next deploy in every environment, so a
    # retired index needs no manual ops step. Exact names only — never patterns
    # — and the delete is idempotent, so later deploys are no-ops.
    #
    # Only add a name whose writer has already been removed from the codebase;
    # during a rolling deploy an old pod could otherwise re-create it. That is
    # harmless (the next pod start drops it again) but means the cleanup does
    # not settle until the rollout completes.
    _OBSOLETE_INDICES: tuple[str, ...] = (
        # AI-14706: completion marker for the AI-14413 denial-code backfill.
        # Elasticsearch auto-created it on first write and, having no mapping
        # file, StartupManager never provisioned it as `main_*` with a bare
        # alias — so it showed up in _cat/indices unprefixed. Its only writer
        # was deleted in AI-14933, whose replacement keeps no state at all.
        "denial_code_backfill_state",
    )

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

    async def get_bootstrap_status_for_reporting(
        self, cluster_state: ClusterSetupState
    ) -> tuple[str, str | None]:
        """Return bootstrap status normalized for product-setup clients.

        Redis may still have a previous rollout's bootstrap marker after
        Elasticsearch reconnect fails. For setup UX purposes, disconnected
        Elasticsearch means bootstrapping cannot be considered complete.
        """
        if not ecm.is_ready() and cluster_state.bootstrap_status == "complete":
            return "not_started", None
        return cluster_state.bootstrap_status, cluster_state.bootstrap_error

    async def ensure_bootstrap_started_if_needed(self, startup_manager_factory) -> bool:
        """Start bootstrap if the current rollout epoch is not already ready.

        Retries in a loop so that if the pod holding the bootstrap lock crashes
        mid-run, this pod picks up the lock once it expires (≤180s) and completes
        bootstrap rather than staying stuck indefinitely.
        """
        while True:
            if await is_bootstrap_ready():
                logger.info(
                    "Startup bootstrap skipped: rollout epoch already ready.",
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
                return True

            logger.info(
                "Bootstrap lock held by another pod; will retry after delay.",
                metadata={
                    "bootstrap_decision": "retry",
                    "reason": "lock_not_confirmed",
                    "retry_interval_s": _BOOTSTRAP_RETRY_INTERVAL_S,
                },
            )
            await asyncio.sleep(_BOOTSTRAP_RETRY_INTERVAL_S)

    def build_startup_manager(self) -> StartupManager:
        """Build a StartupManager bound to the current ECM client."""
        resources_root = get_resource_root_dir()
        return StartupManager(ElasticService(ecm.client), resources_root)

    async def drop_obsolete_indices(self) -> None:
        """Delete retired indices listed in `_OBSOLETE_INDICES`, on every pod start.

        Deliberately here rather than in `StartupManager`: bootstrap is gated by
        the rollout epoch and is skipped entirely once an environment is marked
        ready, so a cleanup placed there would never run on a normal deploy.
        This sits alongside `run_reindex_checks` for the same reason it does.

        Best-effort — dropping a dead index must never break startup.
        """
        es_service = ElasticService(ecm.client)

        for index in self._OBSOLETE_INDICES:
            try:
                if not await es_service.index_exists(index):
                    # Already gone — the common case after the first deploy.
                    continue

                await es_service.delete_index(index)
                logger.info(
                    f"Dropped obsolete index '{index}'.",
                    metadata={
                        "phase": "obsolete_index_cleanup",
                        "index": index,
                        "result": "deleted",
                    },
                )
            except Exception as e:  # noqa: BLE001 - cleanup is never fatal
                logger.warning(
                    f"Could not drop obsolete index '{index}': {e}",
                    metadata={
                        "phase": "obsolete_index_cleanup",
                        "index": index,
                        "result": "skipped",
                    },
                )

    async def run_reindex_checks(self) -> None:
        """Run ReindexManager for all dynamic mapping files on every pod start.

        This is intentionally decoupled from the bootstrap epoch gate so that
        schema drift detection runs on every pod restart, even when bootstrap
        is skipped because the rollout epoch is already marked ready in Redis.
        ReindexManager.run() is idempotent — it returns early if mappings match.
        """
        resources_root = get_resource_root_dir()
        mappings_dir = resources_root / "mappings"
        dynamic_dir = mappings_dir / "dynamic"

        if not dynamic_dir.exists():
            logger.info(
                "No dynamic mappings directory found; skipping reindex checks.",
                metadata={"phase": "reindex_checks", "reason": "dynamic_dir_missing"},
            )
            return

        mapping_files = sorted(dynamic_dir.glob("*.json"))
        if not mapping_files:
            logger.info(
                "No dynamic mapping files found; skipping reindex checks.",
                metadata={"phase": "reindex_checks", "reason": "no_mapping_files"},
            )
            return

        es_service = ElasticService(ecm.client)
        for mapping_path in mapping_files:
            index_name = mapping_path.stem
            try:
                logger.info(
                    f"Running reindex check for index '{index_name}'.",
                    metadata={
                        "phase": "reindex_checks",
                        "index": index_name,
                        "mapping_file": mapping_path.name,
                    },
                )
                reindexer = ReindexManager(
                    es_service,
                    index_name,
                    mappings_dir,
                    environment=self._get_environment(),
                )
                await reindexer.run()
            except Exception as exc:
                logger.error(
                    f"Reindex check failed for index '{index_name}': {exc}",
                    exc_info=True,
                    metadata={
                        "phase": "reindex_checks",
                        "index": index_name,
                        "mapping_file": mapping_path.name,
                    },
                )

    @staticmethod
    def _get_environment() -> str:
        """Return the current environment name from settings."""
        try:
            from app.core.config import settings as _settings  # noqa: PLC0415

            return _settings.AILEVATE_CUSTOMER_ENVIRONMENT
        except Exception:
            return "dev-env"

    async def apply_config_and_schedule_bootstrap(
        self, payload: ElasticConfigRecord
    ) -> bool:
        """Apply config, persist to AKV, and schedule bootstrap run."""
        try:
            async with (
                RedisBootstrapLock(
                    "config_apply", ttl_s=120, heartbeat_interval_s=15, wait_s=0
                ),
                self._config_apply_lock,
                RedisBootstrapLock("bootstrap_run", wait_s=0),
            ):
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

"""Denied-claims executor orchestration built from first-class services."""

from __future__ import annotations

import asyncio
import contextlib
import time
from typing import Any
from uuid import uuid4

from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import (
    ExecutionRuntimeCoordinator,
    KeyBuilder,
    LeaseManager,
    RedisManager,
)

from app.core.config import settings
from app.managers.workflow_manager import WorkflowManager, workflow_manager
from app.queue.models import (
    EnqueueResult,
    QueueExecutionItem,
    SweepResult,
    WorkerOutcome,
)

from .capacity_service import DispatchCapacityService
from .control_service import DeniedClaimsControlService
from .dispatch_coordinator import DispatchCoordinator
from .ready_queue_service import ReadyDispatchQueueService
from .status_service import DeniedClaimsStatusService
from .sweep_history import SweepHistoryService

logger = setup_logging(__name__)


class DeniedClaimsExecutorService:
    """Own denied-claims eligibility sweeps, ready queue, dispatch, and status."""

    def __init__(
        self,
        redis_manager: RedisManager,
        *,
        key_builder: KeyBuilder | None = None,
        workflow_mgr: WorkflowManager | None = None,
        runtime_coordinator: ExecutionRuntimeCoordinator | None = None,
        control_service: DeniedClaimsControlService | None = None,
    ) -> None:
        """Initialize denied-claims services around shared Redis and workflow deps."""
        workflow_dep = workflow_mgr or workflow_manager
        if runtime_coordinator is None:
            raise RuntimeError("Denied-claims runtime coordinator not initialized")
        key_builder = key_builder or KeyBuilder(prefix=settings.SERVICE_NAME)
        self._redis_manager = redis_manager
        self._workflow_manager = workflow_dep
        self._runtime = runtime_coordinator
        self._controls = control_service or DeniedClaimsControlService(
            redis_manager,
            key_builder=key_builder,
        )
        self._sweep_history = SweepHistoryService(
            redis_manager,
            key_builder=key_builder,
        )
        self._ready_queue = ReadyDispatchQueueService(
            redis_manager,
            key_builder=key_builder,
        )
        self._sweep_leases = LeaseManager(redis_manager)
        self._sweep_lock_key = key_builder.ns(
            settings.DENIED_CLAIMS_PIPELINE_SLUG,
            version=1,
        ).key("sweep-lock")
        self._capacity = DispatchCapacityService(
            runtime_coordinator,
            controls=self._controls,
        )
        self._dispatch = DispatchCoordinator(runtime_coordinator, workflow_dep)
        self._last_runtime_reconciliation = 0.0
        self._status = DeniedClaimsStatusService(
            sweep_history=self._sweep_history,
            ready_queue=self._ready_queue,
            dispatch_coordinator=self._dispatch,
            workflow_manager=workflow_dep,
            controls=self._controls,
            capacity=self._capacity,
        )

    @property
    def redis_manager(self) -> RedisManager:
        """Return the shared Redis manager."""
        return self._redis_manager

    @property
    def controls(self) -> DeniedClaimsControlService:
        """Return the mutable denied-claims runtime controls."""
        return self._controls

    @property
    def workflow_manager(self) -> WorkflowManager:
        """Return the injected workflow manager collaborator."""
        return self._workflow_manager

    @property
    def ready_queue(self) -> ReadyDispatchQueueService:
        """Return the ready-to-run queue collaborator."""
        return self._ready_queue

    async def current_sweep_id(self) -> str | None:
        """Return the currently retained sweep ID, if any."""
        return await self._sweep_history.current_sweep_id()

    async def run_enqueue_sweep(self, trigger_source: str) -> SweepResult:
        """Run one hourly/manual eligibility sweep for denied-claims."""
        sweep_id = uuid4().hex
        logger.info(
            "Starting denied-claims enqueue sweep: sweep_id=%s trigger_source=%s",
            sweep_id,
            trigger_source,
        )
        lock_acquired = await self._sweep_leases.acquire(
            self._sweep_lock_key,
            sweep_id,
            settings.EXECUTOR_LEASE_TTL_SECONDS,
        )
        if not lock_acquired:
            logger.info(
                "Skipping denied-claims enqueue sweep because another sweep is active: "
                "sweep_id=%s trigger_source=%s",
                sweep_id,
                trigger_source,
            )
            return SweepResult(
                started=False,
                enqueued=0,
                skipped=0,
                reason="already_running",
            )

        await self._sweep_history.start(trigger_source, sweep_id=sweep_id)
        lock_lost = asyncio.Event()
        renewal_task = asyncio.create_task(
            self._renew_sweep_lock(
                sweep_id=sweep_id,
                lock_lost=lock_lost,
                parent_task=asyncio.current_task(),
            )
        )

        async def _phase_callback(phase: str) -> None:
            await self._sweep_history.set_phase(phase)

        try:
            if not await self._workflow_manager.run_prerequisite_sweep(
                redis_client=self._redis_manager,
                phase_callback=_phase_callback,
            ):
                await self._sweep_history.fail_prerequisites()
                logger.warning(
                    "Denied-claims enqueue sweep prerequisites failed: sweep_id=%s",
                    sweep_id,
                )
                return SweepResult(
                    started=False,
                    enqueued=0,
                    skipped=0,
                    reason="prerequisites_failed",
                )

            await self._sweep_history.set_phase("discovering_candidates")
            connections = await self._workflow_manager.list_candidate_orgs(
                redis_client=self._redis_manager
            )
            logger.info(
                "Denied-claims enqueue sweep discovered candidates: sweep_id=%s "
                "count=%s",
                sweep_id,
                len(connections),
            )
            enqueued = 0
            skipped = 0
            await self._sweep_history.set_phase("submitting_candidates")
            for connection in connections:
                await self._sweep_history.mark_found(connection)
                result = await self.submit_connection(
                    connection,
                    trigger_source=trigger_source,
                    queue_class="fresh",
                    sweep_id=sweep_id,
                )
                if result.accepted and result.reason == "enqueued":
                    enqueued += 1
                elif result.reason == "skipped" or not result.accepted:
                    skipped += 1
                    logger.info(
                        "[org_id:%s] Denied-claims enqueue sweep skipped candidate: "
                        "sweep_id=%s trigger_source=%s connection_id=%s reason=%s "
                        "accepted=%s",
                        result.org_id,
                        sweep_id,
                        trigger_source,
                        connection.get("connection_id"),
                        result.reason,
                        result.accepted,
                    )
                else:
                    logger.info(
                        "[org_id:%s] Denied-claims enqueue sweep accepted candidate: "
                        "sweep_id=%s trigger_source=%s connection_id=%s reason=%s",
                        result.org_id,
                        sweep_id,
                        trigger_source,
                        connection.get("connection_id"),
                        result.reason,
                    )

            await self._sweep_history.finish_success()
            logger.info(
                "Finished denied-claims enqueue sweep: sweep_id=%s enqueued=%s "
                "skipped=%s candidates=%s",
                sweep_id,
                enqueued,
                skipped,
                len(connections),
            )
            return SweepResult(started=True, enqueued=enqueued, skipped=skipped)
        except asyncio.CancelledError:
            if lock_lost.is_set():
                message = "Sweep lock lost during execution"
                await self._sweep_history.fail(message)
                raise RuntimeError(message) from None
            raise
        except Exception as exc:
            await self._sweep_history.fail(str(exc))
            logger.exception(
                "Denied-claims enqueue sweep failed: sweep_id=%s",
                sweep_id,
            )
            raise
        finally:
            renewal_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await renewal_task
            await self._sweep_leases.release(self._sweep_lock_key, sweep_id)

    async def _renew_sweep_lock(
        self,
        *,
        sweep_id: str,
        lock_lost: asyncio.Event,
        parent_task: asyncio.Task[object] | None,
    ) -> None:
        """Renew the active sweep lock until the sweep completes or the lock is lost."""
        while True:
            await asyncio.sleep(settings.EXECUTOR_HEARTBEAT_INTERVAL_SECONDS)
            renewed = await self._sweep_leases.renew(
                self._sweep_lock_key,
                sweep_id,
                settings.EXECUTOR_LEASE_TTL_SECONDS,
            )
            if renewed:
                continue
            logger.error("Denied-claims sweep lock lost for sweep_id=%s", sweep_id)
            lock_lost.set()
            if parent_task is not None:
                parent_task.cancel()
            return

    async def enqueue_org(
        self,
        org_id: str,
        *,
        trigger_source: str,
        queue_class: str = "fresh",
    ) -> EnqueueResult:
        """Evaluate one organization and dispatch or queue it when appropriate."""
        logger.info(
            "[org_id:%s] Manual denied-claims enqueue requested "
            "(trigger_source=%s, queue_class=%s)",
            org_id,
            trigger_source,
            queue_class,
        )
        lookup = await self._workflow_manager.lookup_connection_by_org_id(org_id)
        connection = lookup["connection"]
        if connection is None:
            logger.info(
                "[org_id:%s] Manual enqueue skipped: reason=%s",
                org_id,
                lookup["reason"],
            )
            return EnqueueResult(
                accepted=False,
                reason=str(lookup["reason"]),
                org_id=org_id,
            )
        return await self.submit_connection(
            connection,
            trigger_source=trigger_source,
            queue_class=queue_class,
        )

    async def submit_connection(
        self,
        connection: dict[str, Any],
        *,
        trigger_source: str,
        queue_class: str = "fresh",
        sweep_id: str | None = None,
    ) -> EnqueueResult:
        """Evaluate one org, then dispatch it or place it in the ready queue."""
        org_id = str(connection["org_id"])
        connection_id = str(connection["connection_id"])
        logger.info(
            "[org_id:%s] Submitting denied-claims connection %s "
            "(trigger_source=%s, queue_class=%s, sweep_id=%s)",
            org_id,
            connection_id,
            trigger_source,
            queue_class,
            sweep_id,
        )
        readiness = await self._workflow_manager.evaluate_connection_readiness(
            connection,
            redis_client=self._redis_manager,
        )
        if readiness.outcome == "skipped":
            logger.info(
                "[org_id:%s] Denied-claims submission skipped: reason=%s "
                "connection_id=%s",
                org_id,
                readiness.reason,
                connection_id,
            )
            await self._sweep_history.mark_outcome(
                connection,
                outcome="skipped",
                reason=readiness.reason,
            )
            await self._ready_queue.store_terminal_state(
                connection,
                outcome="skipped",
                detail_reason=readiness.reason,
                sweep_id=sweep_id,
                trigger_source=trigger_source,
            )
            return EnqueueResult(accepted=True, reason="skipped", org_id=org_id)

        if readiness.outcome == "failed":
            logger.warning(
                "[org_id:%s] Denied-claims readiness failed: reason=%s "
                "connection_id=%s",
                org_id,
                readiness.reason,
                connection_id,
            )
            await self._sweep_history.mark_outcome(
                connection,
                outcome="failed",
                reason=readiness.reason,
            )
            await self._ready_queue.store_terminal_state(
                connection,
                outcome="failed",
                detail_reason=readiness.reason,
                sweep_id=sweep_id,
                trigger_source=trigger_source,
            )
            return EnqueueResult(
                accepted=False,
                reason=readiness.reason or "eligibility_failed",
                org_id=org_id,
            )

        if await self._ready_queue.has_active_membership(org_id):
            logger.info(
                "[org_id:%s] Denied-claims submission not accepted because org "
                "already has local queue ownership",
                org_id,
            )
            await self._sweep_history.mark_outcome(
                connection,
                outcome="not_queued",
                reason="already_active",
            )
            return EnqueueResult(
                accepted=False,
                reason="already_active",
                org_id=org_id,
            )

        available_slots = await self.available_dispatch_slots()
        logger.info(
            "[org_id:%s] Denied-claims ready for submission; "
            "available_dispatch_slots=%s",
            org_id,
            available_slots,
        )
        dispatch_enabled = await self._controls.dispatch_enabled()
        if available_slots > 0 and dispatch_enabled:
            runtime_record = await self._dispatch.ensure_ready_runtime(
                connection,
                trigger_source=trigger_source,
            )
            if runtime_record is None:
                logger.info(
                    "[org_id:%s] Denied-claims submission not queued because runtime "
                    "is already active",
                    org_id,
                )
                await self._sweep_history.mark_outcome(
                    connection,
                    outcome="not_queued",
                    reason="already_active",
                )
                return EnqueueResult(
                    accepted=False,
                    reason="already_active",
                    org_id=org_id,
                )

            dispatch_result = await self._dispatch.dispatch_ready_connection(
                connection,
                redis_client=self._redis_manager,
            )
            if dispatch_result.outcome == "success":
                logger.info(
                    "[org_id:%s] Denied-claims connection dispatched immediately",
                    org_id,
                )
                await self._sweep_history.mark_outcome(
                    connection,
                    outcome="dispatched",
                )
                await self._ready_queue.store_terminal_state(
                    connection,
                    outcome="success",
                    detail_reason=None,
                    sweep_id=sweep_id,
                    trigger_source=trigger_source,
                    execution_id=getattr(dispatch_result, "execution_id", None),
                )
                return EnqueueResult(accepted=True, reason="dispatched", org_id=org_id)

            await self._dispatch.release_executor_runtime(org_id)
            logger.warning(
                "[org_id:%s] Immediate denied-claims dispatch failed: reason=%s",
                org_id,
                dispatch_result.reason,
            )
            await self._sweep_history.mark_outcome(
                connection,
                outcome="failed",
                reason=dispatch_result.reason,
            )
            await self._ready_queue.store_terminal_state(
                connection,
                outcome="failed",
                detail_reason=dispatch_result.reason,
                sweep_id=sweep_id,
                trigger_source=trigger_source,
                execution_id=getattr(dispatch_result, "execution_id", None),
            )
            return EnqueueResult(
                accepted=False,
                reason=dispatch_result.reason or "downstream_dispatch_failed",
                org_id=org_id,
            )
        if not dispatch_enabled:
            logger.info(
                "[org_id:%s] Immediate denied-claims dispatch skipped because "
                "dispatch is disabled; queuing for later",
                org_id,
            )

        if await self._dispatch.get_runtime_record(org_id) is not None:
            logger.info(
                "[org_id:%s] Denied-claims submission not queued because runtime "
                "is already dispatched or running",
                org_id,
            )
            await self._sweep_history.mark_outcome(
                connection,
                outcome="not_queued",
                reason="already_active",
            )
            return EnqueueResult(
                accepted=False,
                reason="already_active",
                org_id=org_id,
            )

        queued = await self._ready_queue.enqueue_ready_connection(
            connection,
            queue_class=queue_class,
            trigger_source=trigger_source,
            sweep_id=sweep_id,
        )
        if queued.accepted:
            logger.info(
                "[org_id:%s] Denied-claims connection queued for later dispatch "
                "(queue_class=%s)",
                org_id,
                queue_class,
            )
            await self._sweep_history.mark_outcome(connection, outcome="queued")
        else:
            logger.warning(
                "[org_id:%s] Failed to queue denied-claims connection: reason=%s",
                org_id,
                queued.reason,
            )
            await self._sweep_history.mark_outcome(
                connection,
                outcome="failed",
                reason=queued.reason,
            )
        return queued

    async def available_dispatch_slots(self) -> int:
        """Return current free workflow-dispatch capacity."""
        available_slots = await self._capacity.available_slots()
        if available_slots > 0:
            return available_slots

        now = time.monotonic()
        if (
            now - self._last_runtime_reconciliation
            < settings.DENIED_CLAIMS_RUNTIME_RECONCILIATION_INTERVAL_SECONDS
        ):
            return available_slots
        self._last_runtime_reconciliation = now

        released_org_ids = await self._dispatch.release_terminal_runtime_records(
            redis_client=self._redis_manager,
        )
        if not released_org_ids:
            return available_slots

        logger.info(
            "Rechecking denied-claims dispatch capacity after releasing terminal "
            "runtime records: org_ids=%s",
            released_org_ids,
        )
        return await self._capacity.available_slots()

    async def dequeue_next_ready(self) -> QueueExecutionItem | None:
        """Return the next ready-to-run org from the visible ready queue."""
        return await self._ready_queue.dequeue_next_ready()

    async def dequeue_next(self) -> QueueExecutionItem | None:
        """Compatibility alias for the next ready-to-run org dequeue."""
        return await self.dequeue_next_ready()

    async def renew_lease(self, org_id: str, owner_id: str) -> bool:
        """Renew the ready-queue dispatch lease."""
        return await self._ready_queue.renew_lease(org_id, owner_id)

    async def dispatch_queue_item(self, item: QueueExecutionItem) -> None:
        """Dispatch one already-ready queue item and persist its terminal state."""
        logger.info(
            "[org_id:%s] Dispatching denied-claims ready-queue item "
            "(queue_class=%s, owner_id=%s)",
            item.org_id,
            item.queue_class,
            item.owner_id,
        )
        connection = {
            "org_id": item.org_id,
            "connection_id": item.payload["connection_id"],
            "is_notes": item.payload.get("is_notes", False),
            "frequency": item.payload.get("frequency"),
            "last_processed_at": item.payload.get("last_processed_at"),
        }
        runtime_record = await self._dispatch.ensure_ready_runtime(
            connection,
            trigger_source=item.payload.get("last_trigger_source") or item.queue_class,
        )
        if runtime_record is None:
            await self._ready_queue.abandon_dispatch(
                item.org_id,
                item.owner_id,
                reason="runtime_already_active",
            )
            logger.info(
                "[org_id:%s] Ready-queue dispatch skipped because runtime is active "
                "elsewhere",
                item.org_id,
            )
            return

        result = await self._dispatch.dispatch_ready_connection(
            connection,
            redis_client=self._redis_manager,
        )
        if result.outcome != "success":
            await self._dispatch.release_executor_runtime(item.org_id)
        await self._ready_queue.complete_dispatch(
            item.org_id,
            item.owner_id,
            outcome=result.outcome,
            detail_reason=result.reason,
            execution_id=getattr(result, "execution_id", None),
        )
        logger.info(
            "[org_id:%s] Completed denied-claims ready-queue dispatch: "
            "outcome=%s reason=%s",
            item.org_id,
            result.outcome,
            result.reason,
        )

    async def complete_run(
        self,
        org_id: str,
        owner_id: str,
        *,
        outcome: WorkerOutcome,
        detail_reason: str | None = None,
    ) -> None:
        """Compatibility alias for completing one ready-queue dispatch."""
        if outcome != "success":
            await self._dispatch.release_executor_runtime(org_id)
        await self._ready_queue.complete_dispatch(
            org_id,
            owner_id,
            outcome=outcome,
            detail_reason=detail_reason,
        )

    async def remove_queued_org(self, org_id: str, *, force: bool = False) -> bool:
        """Remove one org from queue/runtime state."""
        removed = await self._ready_queue.remove_queued_org(org_id)
        if force:
            released_runtime = await self._dispatch.release_runtime(org_id)
        else:
            released_runtime = await self._dispatch.release_executor_runtime(org_id)
        logger.info(
            "[org_id:%s] Remove denied-claims queued org requested: force=%s "
            "removed_queue=%s released_runtime=%s",
            org_id,
            force,
            removed,
            released_runtime,
        )
        return removed or released_runtime

    async def remove_all_queued_orgs(self) -> dict[str, Any]:
        """Remove all orgs from executor-owned queued or dispatched state."""
        queue_snapshot = await self._ready_queue.get_queue_snapshot()
        queue = queue_snapshot["queue"]
        candidate_org_ids = set(queue["fresh_org_ids"]) | set(queue["rerun_org_ids"])
        candidate_org_ids.update(
            await self._dispatch.list_executor_owned_runtime_org_ids()
        )

        removed_org_ids: list[str] = []
        for org_id in sorted(candidate_org_ids):
            if await self.remove_queued_org(org_id, force=False):
                removed_org_ids.append(org_id)

        logger.info(
            "Removed denied-claims executor-owned org state: requested=%s removed=%s",
            len(candidate_org_ids),
            len(removed_org_ids),
        )
        return {
            "status": "removed",
            "removed_count": len(removed_org_ids),
            "org_ids": removed_org_ids,
        }

    async def get_org_state(self, org_id: str) -> dict[str, Any] | None:
        """Return retained denied-claims state for one org."""
        local_state = await self._ready_queue.get_org_state(org_id)
        runtime_state = await self._dispatch.get_active_runtime_record(org_id)

        if local_state is None:
            return runtime_state
        if runtime_state is None:
            return await self._merge_latest_workflow_execution(local_state)

        merged = dict(local_state)
        merged.update(
            {
                "state": runtime_state["state"],
                "execution_id": runtime_state.get("execution_id")
                or local_state.get("execution_id"),
                "connection_id": runtime_state.get("connection_id")
                or local_state.get("connection_id"),
                "owner_service": runtime_state.get("owner_service"),
                "owner_instance_id": runtime_state.get("owner_instance_id"),
                "trigger_source": runtime_state.get("trigger_source"),
                "queued_at": runtime_state.get("queued_at"),
                "dispatched_at": runtime_state.get("dispatched_at"),
                "running_at": runtime_state.get("running_at"),
                "updated_at": runtime_state.get("updated_at"),
            }
        )
        metadata = runtime_state.get("metadata") or {}
        if metadata:
            merged.update(
                {
                    "is_notes": metadata.get("is_notes", merged.get("is_notes")),
                    "frequency": metadata.get("frequency", merged.get("frequency")),
                    "last_processed_at": metadata.get(
                        "last_processed_at",
                        merged.get("last_processed_at"),
                    ),
                }
            )
        return merged

    async def _merge_latest_workflow_execution(
        self,
        local_state: dict[str, Any],
    ) -> dict[str, Any]:
        """Overlay terminal workflow execution status onto retained executor state."""
        if (
            local_state.get("state") != "idle"
            or local_state.get("last_run_outcome") != "success"
        ):
            return local_state

        org_id = local_state.get("org_id")
        if not org_id:
            return local_state

        lookup = getattr(
            self._workflow_manager,
            "get_latest_denied_claims_execution_state",
            None,
        )
        if lookup is None:
            return local_state

        expected_execution_id = local_state.get("execution_id")
        latest = await lookup(
            org_id,
            redis_client=self._redis_manager,
            execution_id=expected_execution_id,
        )
        if not latest:
            return local_state
        if (
            expected_execution_id
            and latest.get("execution_id")
            and latest["execution_id"] != expected_execution_id
        ):
            return local_state

        status = latest.get("workflow_status")
        merged = dict(local_state)
        merged.update(
            {
                "execution_id": latest.get("execution_id")
                or local_state.get("execution_id"),
                "workflow_status": status,
                "workflow_start_time": latest.get("workflow_start_time"),
                "workflow_end_time": latest.get("workflow_end_time"),
                "workflow_errors": latest.get("workflow_errors"),
            }
        )
        if status in {"success", "partial_success", "failed", "interrupted", "skipped"}:
            merged["last_run_outcome"] = status
            merged["last_run_success"] = status in {"success", "partial_success"}
            if status in {"failed", "interrupted"}:
                merged["last_failure_reason"] = status
        return merged

    async def get_queue_snapshot(
        self,
        *,
        worker_enabled: bool | None = None,
    ) -> dict[str, Any]:
        """Return the visible ready-queue snapshot."""
        queue_snapshot = await self._ready_queue.get_queue_snapshot()
        running_snapshot = await self._dispatch.get_runtime_snapshot()
        controls = await self._controls.snapshot()
        counts_by_state = running_snapshot["active"]["counts_by_state"]
        capacity = await self._capacity.snapshot(
            active_dispatches=(
                counts_by_state.get("dispatched", 0) + counts_by_state.get("running", 0)
            )
        )
        queue_count = queue_snapshot["queue"]["counts"]["total"]
        return {
            "queue": queue_snapshot["queue"],
            "running": {
                "org_ids": running_snapshot["running_org_ids"],
                "count": len(running_snapshot["running_org_ids"]),
                "organizations": running_snapshot["organizations"],
            },
            "active": running_snapshot["active"],
            "capacity": capacity,
            "dispatcher": self._status.build_dispatcher_summary(
                worker_enabled=bool(worker_enabled),
                dispatch_enabled=bool(controls["dispatch_enabled"]),
                available_slots=capacity["available_slots"],
                queued_count=queue_count,
            ),
        }

    async def enqueue_connection(
        self,
        connection: dict[str, Any],
        *,
        queue_class: str,
        trigger_source: str,
        sweep_id: str | None = None,
    ) -> EnqueueResult:
        """Compatibility alias for enqueuing one already-ready connection."""
        return await self._ready_queue.enqueue_ready_connection(
            connection,
            queue_class=queue_class,
            trigger_source=trigger_source,
            sweep_id=sweep_id,
        )

    async def get_runtime_snapshot(self) -> dict[str, Any]:
        """Return cross-service live runtime ownership for denied-claims."""
        return await self._dispatch.get_runtime_snapshot()

    async def build_status(
        self,
        *,
        worker_enabled: bool,
        scheduler_enabled: bool,
    ) -> dict:
        """Return the full denied-claims status response."""
        return await self._status.build_status(
            worker_enabled=worker_enabled,
            scheduler_enabled=scheduler_enabled,
        )

    async def build_sweep_details(self) -> dict:
        """Return the retained details for the last denied-claims sweep."""
        return await self._status.build_sweep_details()

    async def build_prerequisite_summary(self) -> dict:
        """Return the compact prerequisite readiness summary."""
        return await self._status.build_prerequisite_summary()

    async def build_prerequisite_details(self) -> dict:
        """Return the full prerequisite readiness details."""
        return await self._status.build_prerequisite_details()

    async def get_controls(self) -> dict[str, int | bool]:
        """Return the current denied-claims runtime controls."""
        return await self._controls.snapshot()

    async def update_controls(
        self,
        *,
        max_concurrent: int | None = None,
        scheduler_enabled: bool | None = None,
        dispatch_enabled: bool | None = None,
        sweep_interval_minutes: int | None = None,
    ) -> dict[str, int | bool]:
        """Update the mutable denied-claims runtime controls."""
        return await self._controls.update(
            max_concurrent=max_concurrent,
            scheduler_enabled=scheduler_enabled,
            dispatch_enabled=dispatch_enabled,
            sweep_interval_minutes=sweep_interval_minutes,
        )

    async def get_last_organization_sweep(self) -> dict[str, Any]:
        """Return the last denied-claims sweep summary."""
        return await self._sweep_history.summary()

    async def get_sweep_status(self) -> dict[str, Any]:
        """Compatibility view of the last sweep lifecycle state."""
        summary = await self._sweep_history.summary()
        return {
            "active": summary["active"],
            "phase": summary["phase"],
            "last_started_at": summary["started_at"],
            "last_completed_at": summary["completed_at"],
            "last_trigger_source": summary["trigger_source"],
            "last_result": summary["result"],
            "last_error": summary["error"],
            "last_counts": {
                "discovered": summary["orgs_found"],
                "enqueued": summary["orgs_queued"],
                "skipped": summary["orgs_skipped"],
            },
        }

    async def get_prerequisite_statuses(self) -> dict[str, Any]:
        """Return prerequisite readiness details for denied-claims."""
        return await self._workflow_manager.get_prerequisite_statuses(
            redis_client=self._redis_manager
        )

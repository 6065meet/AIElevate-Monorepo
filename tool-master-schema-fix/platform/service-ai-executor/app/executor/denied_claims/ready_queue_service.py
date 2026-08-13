"""Workflow-facing ready queue for denied-claims execution."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import (
    KeyBuilder,
    LeaseManager,
    PendingQueueManager,
    QueueMembershipManager,
    RedisManager,
    StateStore,
)
from library_ai_redis_client.models.queue import QueueMembershipRecord

from app.core.config import settings
from app.queue.models import (
    EnqueueResult,
    QueueClass,
    QueueExecutionItem,
    WorkerOutcome,
)

logger = setup_logging(__name__)


class ReadyDispatchQueueService:
    """Own the visible queue of ready-to-run orgs waiting for workflow capacity."""

    def __init__(
        self,
        redis_manager: RedisManager,
        *,
        key_builder: KeyBuilder | None = None,
    ) -> None:
        """Initialize queue, membership, lease, and retained state helpers."""
        self._redis_manager = redis_manager
        self._keys = key_builder or KeyBuilder(prefix=settings.SERVICE_NAME)
        self._pending = PendingQueueManager(redis_manager)
        self._memberships = QueueMembershipManager(redis_manager)
        self._leases = LeaseManager(redis_manager)
        self._state = StateStore(redis_manager)
        pipeline_ns = settings.DENIED_CLAIMS_PIPELINE_SLUG
        queue_ns = self._keys.ns(pipeline_ns, version=1)
        self._fresh_queue_key = queue_ns.key("queue", "fresh")
        self._rerun_queue_key = queue_ns.key("queue", "rerun")
        self._membership_ns = self._keys.ns(
            f"{pipeline_ns}:queue-membership",
            version=1,
        )
        self._membership_index_key = self._membership_ns.key("active")
        self._state_ns = self._keys.ns(f"{pipeline_ns}:org-state", version=1)
        self._lease_ns = self._keys.ns(f"{pipeline_ns}:lease", version=1)

    @property
    def redis_manager(self) -> RedisManager:
        """Return the Redis manager backing the ready queue."""
        return self._redis_manager

    @property
    def pending_manager(self) -> PendingQueueManager:
        """Return the pending-queue Redis helper."""
        return self._pending

    @property
    def membership_manager(self) -> QueueMembershipManager:
        """Return the queue-membership Redis helper."""
        return self._memberships

    @property
    def lease_manager(self) -> LeaseManager:
        """Return the lease Redis helper."""
        return self._leases

    async def enqueue_ready_connection(
        self,
        connection: dict[str, Any],
        *,
        queue_class: QueueClass,
        trigger_source: str,
        sweep_id: str | None = None,
    ) -> EnqueueResult:
        """Place one ready-to-run organization into the visible wait queue."""
        org_id = str(connection["org_id"])
        membership_key = self._membership_key(org_id)
        queued_membership = self._queued_membership_record(
            org_id,
            queue_class,
            trigger_source=trigger_source,
        )
        accepted = await self._memberships.mark_enqueued_if_idle(
            membership_key,
            index_key=self._membership_index_key,
            item_id=org_id,
            queue_name=queue_class,
            owner_id=trigger_source,
            metadata={"trigger_source": trigger_source},
        )
        if not accepted and await self._clear_stale_local_membership(org_id):
            accepted = await self._memberships.mark_enqueued_if_idle(
                membership_key,
                index_key=self._membership_index_key,
                item_id=org_id,
                queue_name=queue_class,
                owner_id=trigger_source,
                metadata={"trigger_source": trigger_source},
            )
        if not accepted:
            logger.info(
                "[org_id:%s] Ready queue enqueue rejected because org is already "
                "active (queue_class=%s, trigger_source=%s)",
                org_id,
                queue_class,
                trigger_source,
            )
            return EnqueueResult(
                accepted=False,
                reason="already_active",
                org_id=org_id,
            )

        state = await self._load_org_state(org_id)
        now = self._now()
        state.update(
            {
                "org_id": org_id,
                "connection_id": connection["connection_id"],
                "is_notes": bool(connection.get("is_notes", False)),
                "created_at": connection.get("created_at"),
                "frequency": connection.get("frequency"),
                "last_processed_at": connection.get("last_processed_at"),
                "state": "queued",
                "queue_class": queue_class,
                "last_enqueued_at": now,
                "last_trigger_source": trigger_source,
                "last_sweep_id": sweep_id,
                "times_enqueued": int(state.get("times_enqueued", 0)) + 1,
            }
        )
        await self._state.set_json(self._state_key(org_id), state)
        if not await self._pending.push(self._queue_key(queue_class), org_id):
            logger.error(
                "[org_id:%s] Ready queue pending push failed "
                "(queue_class=%s, trigger_source=%s)",
                org_id,
                queue_class,
                trigger_source,
            )
            await self._memberships.clear_membership_if_matches(
                membership_key,
                index_key=self._membership_index_key,
                item_id=org_id,
                expected=queued_membership,
            )
            state.update({"state": "idle", "queue_class": None})
            await self._state.set_json(
                self._state_key(org_id),
                state,
                ttl_s=settings.EXECUTOR_IDLE_STATE_TTL_SECONDS,
            )
            return EnqueueResult(
                accepted=False,
                reason="queue_write_failed",
                org_id=org_id,
            )
        logger.info(
            "[org_id:%s] Ready queue enqueue accepted "
            "(queue_class=%s, trigger_source=%s, sweep_id=%s)",
            org_id,
            queue_class,
            trigger_source,
            sweep_id,
        )
        return EnqueueResult(accepted=True, reason="enqueued", org_id=org_id)

    async def has_active_membership(self, org_id: str) -> bool:
        """Return whether an org already has live local queue ownership."""
        if await self._clear_stale_local_membership(org_id):
            return False
        membership = await self._memberships.get_membership(
            self._membership_key(org_id)
        )
        return membership is not None

    async def dequeue_next_ready(self) -> QueueExecutionItem | None:
        """Claim the oldest ready-to-dispatch queue item by organization created_at."""
        unavailable: set[tuple[QueueClass, str]] = set()
        while True:
            candidates: list[tuple[datetime, QueueClass, str, dict[str, Any]]] = []
            for queue_class in ("fresh", "rerun"):
                pending = await self._pending.peek(self._queue_key(queue_class))
                for org_id in pending:
                    if (queue_class, org_id) in unavailable:
                        continue
                    if await self._remove_stale_queue_entry(
                        org_id,
                        queue_class=queue_class,
                    ):
                        continue
                    state = await self._load_org_state(org_id)
                    candidates.append(
                        (
                            self._fifo_sort_timestamp(state),
                            queue_class,
                            org_id,
                            state,
                        )
                    )

            if not candidates:
                return None

            _, queue_class, org_id, state = min(
                candidates,
                key=lambda candidate: (candidate[0], candidate[1], candidate[2]),
            )
            membership_key = self._membership_key(org_id)
            current_membership = await self._memberships.get_membership(membership_key)
            if current_membership is None or (
                current_membership.state != "queued"
                or current_membership.queue_name != queue_class
            ):
                unavailable.add((queue_class, org_id))
                continue

            owner_id = uuid4().hex
            lease_acquired = await self._leases.acquire(
                self._lease_key(org_id),
                owner_id,
                settings.EXECUTOR_LEASE_TTL_SECONDS,
            )
            if not lease_acquired:
                logger.info(
                    "[org_id:%s] Ready queue lease unavailable; leaving item queued "
                    "(queue_class=%s)",
                    org_id,
                    queue_class,
                )
                unavailable.add((queue_class, org_id))
                continue

            transitioned = await self._memberships.mark_running_if_queued(
                membership_key,
                index_key=self._membership_index_key,
                item_id=org_id,
                queue_name=queue_class,
                owner_id=owner_id,
                metadata={"started_at": self._now()},
            )
            if not transitioned:
                logger.info(
                    "[org_id:%s] Ready queue item was not transitioned to running; "
                    "releasing lease (queue_class=%s)",
                    org_id,
                    queue_class,
                )
                await self._leases.release(self._lease_key(org_id), owner_id)
                unavailable.add((queue_class, org_id))
                continue

            removed = await self._pending.remove(
                self._queue_key(queue_class),
                org_id,
                count=1,
            )
            if removed < 1:
                logger.warning(
                    "[org_id:%s] Ready queue item transitioned to running but "
                    "pending removal failed; reverting membership",
                    org_id,
                )
                await self._memberships.mark_idle_if_running(
                    membership_key,
                    index_key=self._membership_index_key,
                    item_id=org_id,
                    owner_id=owner_id,
                )
                await self._leases.release(self._lease_key(org_id), owner_id)
                unavailable.add((queue_class, org_id))
                continue

            state.update(
                {
                    "state": "running",
                    "queue_class": queue_class,
                    "last_started_at": self._now(),
                    "last_run_id": owner_id,
                    "times_started": int(state.get("times_started", 0)) + 1,
                }
            )
            await self._state.set_json(self._state_key(org_id), state)
            logger.info(
                "[org_id:%s] Ready queue item claimed for dispatch "
                "(queue_class=%s, owner_id=%s)",
                org_id,
                queue_class,
                owner_id,
            )
            return QueueExecutionItem(
                org_id=org_id,
                queue_class=queue_class,
                owner_id=owner_id,
                payload=state,
            )

    async def renew_lease(self, org_id: str, owner_id: str) -> bool:
        """Renew the active lease for one ready-queue dispatch."""
        return await self._leases.renew(
            self._lease_key(org_id),
            owner_id,
            settings.EXECUTOR_LEASE_TTL_SECONDS,
        )

    async def complete_dispatch(
        self,
        org_id: str,
        owner_id: str,
        *,
        outcome: WorkerOutcome,
        detail_reason: str | None = None,
        execution_id: str | None = None,
    ) -> dict[str, Any]:
        """Mark one dispatched queue item idle and persist retained terminal state."""
        await self._leases.release(self._lease_key(org_id), owner_id)
        await self._memberships.mark_idle_if_running(
            self._membership_key(org_id),
            index_key=self._membership_index_key,
            item_id=org_id,
            owner_id=owner_id,
        )
        state = await self._load_org_state(org_id)
        state.update(
            {
                "state": "idle",
                "queue_class": None,
                "last_finished_at": self._now(),
                "execution_id": execution_id or state.get("execution_id"),
                "last_run_success": outcome == "success",
                "last_run_outcome": outcome,
                "last_failure_reason": detail_reason if outcome == "failed" else None,
                "last_skip_reason": detail_reason if outcome == "skipped" else None,
                "times_completed": int(state.get("times_completed", 0)) + 1,
            }
        )
        await self._state.set_json(
            self._state_key(org_id),
            state,
            ttl_s=settings.EXECUTOR_IDLE_STATE_TTL_SECONDS,
        )
        logger.info(
            "[org_id:%s] Ready queue dispatch completed (outcome=%s, reason=%s)",
            org_id,
            outcome,
            detail_reason,
        )
        return state

    async def abandon_dispatch(
        self,
        org_id: str,
        owner_id: str,
        *,
        reason: str,
    ) -> dict[str, Any]:
        """Release a claimed queue item without recording a terminal outcome."""
        await self._leases.release(self._lease_key(org_id), owner_id)
        await self._memberships.mark_idle_if_running(
            self._membership_key(org_id),
            index_key=self._membership_index_key,
            item_id=org_id,
            owner_id=owner_id,
        )
        state = await self._load_org_state(org_id)
        state.update(
            {
                "state": "idle",
                "queue_class": None,
                "last_finished_at": self._now(),
                "last_abandoned_reason": reason,
            }
        )
        await self._state.set_json(
            self._state_key(org_id),
            state,
            ttl_s=settings.EXECUTOR_IDLE_STATE_TTL_SECONDS,
        )
        logger.info(
            "[org_id:%s] Ready queue dispatch abandoned (reason=%s)",
            org_id,
            reason,
        )
        return state

    async def store_terminal_state(
        self,
        connection: dict[str, Any],
        *,
        outcome: WorkerOutcome,
        detail_reason: str | None,
        sweep_id: str | None,
        trigger_source: str,
        execution_id: str | None = None,
    ) -> dict[str, Any]:
        """Persist one terminal org state without placing it into the ready queue."""
        org_id = str(connection["org_id"])
        state = await self._load_org_state(org_id)
        state.update(
            {
                "org_id": org_id,
                "connection_id": connection["connection_id"],
                "is_notes": bool(connection.get("is_notes", False)),
                "created_at": connection.get("created_at"),
                "frequency": connection.get("frequency"),
                "last_processed_at": connection.get("last_processed_at"),
                "state": "idle",
                "queue_class": None,
                "last_trigger_source": trigger_source,
                "last_sweep_id": sweep_id,
                "last_finished_at": self._now(),
                "execution_id": execution_id or state.get("execution_id"),
                "last_run_success": outcome == "success",
                "last_run_outcome": outcome,
                "last_failure_reason": detail_reason if outcome == "failed" else None,
                "last_skip_reason": detail_reason if outcome == "skipped" else None,
                "times_completed": int(state.get("times_completed", 0)) + 1,
            }
        )
        await self._state.set_json(
            self._state_key(org_id),
            state,
            ttl_s=settings.EXECUTOR_IDLE_STATE_TTL_SECONDS,
        )
        logger.info(
            "[org_id:%s] Stored denied-claims terminal state "
            "(outcome=%s, reason=%s, sweep_id=%s, trigger_source=%s)",
            org_id,
            outcome,
            detail_reason,
            sweep_id,
            trigger_source,
        )
        return state

    async def remove_queued_org(self, org_id: str) -> bool:
        """Remove one org from the visible ready queue."""
        membership = await self._memberships.get_membership(
            self._membership_key(org_id)
        )
        if (
            membership is None
            or membership.state != "queued"
            or membership.queue_name is None
        ):
            logger.info(
                "[org_id:%s] Ready queue remove skipped because org is not queued",
                org_id,
            )
            return False
        cleared = await self._memberships.clear_membership_if_matches(
            self._membership_key(org_id),
            index_key=self._membership_index_key,
            item_id=org_id,
            expected=membership,
        )
        if not cleared:
            logger.info(
                "[org_id:%s] Ready queue remove skipped because membership changed",
                org_id,
            )
            return False
        await self._pending.remove(
            self._queue_key(membership.queue_name),
            org_id,
            count=1,
        )
        state = await self._load_org_state(org_id)
        state.update(
            {
                "state": "idle",
                "queue_class": None,
                "last_finished_at": self._now(),
                "last_run_success": False,
            }
        )
        await self._state.set_json(
            self._state_key(org_id),
            state,
            ttl_s=settings.EXECUTOR_IDLE_STATE_TTL_SECONDS,
        )
        logger.info(
            "[org_id:%s] Ready queue item removed (queue_class=%s)",
            org_id,
            membership.queue_name,
        )
        return True

    async def get_org_state(self, org_id: str) -> dict[str, Any] | None:
        """Return the retained org state for one denied-claims org."""
        return await self._state.get_json(self._state_key(org_id))

    async def get_queue_snapshot(self) -> dict[str, Any]:
        """Return the current visible ready-queue snapshot."""
        fresh = await self._pending.peek(self._fresh_queue_key)
        rerun = await self._pending.peek(self._rerun_queue_key)
        stale_entry_removed = False
        for queue_class, org_ids in (("fresh", fresh), ("rerun", rerun)):
            for org_id in org_ids:
                membership = await self._memberships.get_membership(
                    self._membership_key(org_id)
                )
                if membership is not None:
                    continue
                stale_entry_removed = (
                    await self._remove_stale_queue_entry(
                        org_id,
                        queue_class=queue_class,
                    )
                    or stale_entry_removed
                )
        if stale_entry_removed:
            fresh = await self._pending.peek(self._fresh_queue_key)
            rerun = await self._pending.peek(self._rerun_queue_key)

        active_ids = await self._memberships.list_active_ids(self._membership_index_key)
        queue_organizations: list[dict[str, Any]] = []
        for org_id in active_ids:
            membership = await self._memberships.get_membership(
                self._membership_key(org_id)
            )
            if membership is None:
                await self._memberships.clear_membership(
                    self._membership_key(org_id),
                    index_key=self._membership_index_key,
                    item_id=org_id,
                )
                continue
            if membership.state != "queued":
                continue
            state = await self.get_org_state(org_id)
            if state is not None:
                queue_organizations.append(
                    {
                        "org_id": org_id,
                        "connection_id": state.get("connection_id"),
                        "queue_class": membership.queue_name,
                        "state": state.get("state"),
                        "execution_id": state.get("execution_id"),
                        "created_at": state.get("created_at"),
                    }
                )
        return {
            "queue": {
                "fresh_org_ids": fresh,
                "rerun_org_ids": rerun,
                "counts": {
                    "fresh": len(fresh),
                    "rerun": len(rerun),
                    "total": len(fresh) + len(rerun),
                },
                "organizations": sorted(
                    queue_organizations,
                    key=lambda item: (item.get("queue_class") or "", item["org_id"]),
                ),
            },
        }

    def _queue_key(self, queue_class: QueueClass) -> str:
        if queue_class == "fresh":
            return self._fresh_queue_key
        return self._rerun_queue_key

    def _queued_membership_record(
        self,
        org_id: str,
        queue_class: QueueClass,
        *,
        trigger_source: str,
    ) -> QueueMembershipRecord:
        return QueueMembershipRecord(
            item_id=org_id,
            state="queued",
            queue_name=queue_class,
            owner_id=trigger_source,
            metadata={"trigger_source": trigger_source},
        )

    def _membership_key(self, org_id: str) -> str:
        return self._membership_ns.key(org_id)

    def _state_key(self, org_id: str) -> str:
        return self._state_ns.key(org_id)

    def _lease_key(self, org_id: str) -> str:
        return self._lease_ns.key("org", org_id)

    async def _load_org_state(self, org_id: str) -> dict[str, Any]:
        return await self._state.get_json(self._state_key(org_id)) or {}

    async def _clear_stale_local_membership(self, org_id: str) -> bool:
        membership = await self._memberships.get_membership(
            self._membership_key(org_id)
        )
        if membership is None:
            return False
        if membership.state == "queued":
            return await self._clear_stale_queued_membership(org_id, membership)
        if membership.state == "running":
            return await self._clear_stale_running_membership(org_id, membership)
        return False

    async def _clear_stale_queued_membership(
        self,
        org_id: str,
        membership: QueueMembershipRecord,
    ) -> bool:
        expected_queue = membership.queue_name
        if expected_queue not in {"fresh", "rerun"}:
            return await self._clear_stale_membership(org_id, membership)

        pending = await self._pending.peek(self._queue_key(expected_queue))
        if org_id in pending:
            return False

        logger.info(
            "[org_id:%s] Clearing stale ready-queue membership without pending "
            "entry (queue_class=%s)",
            org_id,
            expected_queue,
        )
        return await self._clear_stale_membership(org_id, membership)

    async def _clear_stale_running_membership(
        self,
        org_id: str,
        membership: QueueMembershipRecord,
    ) -> bool:
        lease_owner = await self._leases.get_owner(self._lease_key(org_id))
        if membership.owner_id and lease_owner == membership.owner_id:
            return False

        logger.info(
            "[org_id:%s] Clearing stale ready-queue running membership without "
            "matching active lease",
            org_id,
        )
        return await self._clear_stale_membership(org_id, membership)

    async def _clear_stale_membership(
        self,
        org_id: str,
        membership: QueueMembershipRecord,
    ) -> bool:
        return await self._memberships.clear_membership_if_matches(
            self._membership_key(org_id),
            index_key=self._membership_index_key,
            item_id=org_id,
            expected=membership,
        )

    async def _remove_stale_queue_entry(
        self,
        org_id: str,
        *,
        queue_class: QueueClass,
    ) -> bool:
        membership = await self._memberships.get_membership(
            self._membership_key(org_id)
        )
        if membership is None:
            logger.info(
                "[org_id:%s] Removing stale ready-queue entry without membership "
                "(queue_class=%s)",
                org_id,
                queue_class,
            )
            await self._pending.remove(
                self._queue_key(queue_class),
                org_id,
                count=1,
            )
            return True
        if membership.state != "queued" or membership.queue_name != queue_class:
            logger.info(
                "[org_id:%s] Removing stale ready-queue entry with membership "
                "state=%s queue_name=%s expected_queue_class=%s",
                org_id,
                membership.state,
                membership.queue_name,
                queue_class,
            )
            await self._pending.remove(
                self._queue_key(queue_class),
                org_id,
                count=1,
            )
            return True
        return False

    def _fifo_sort_timestamp(self, state: dict[str, Any]) -> datetime:
        timestamp = state.get("created_at") or state.get("last_enqueued_at")
        if isinstance(timestamp, str):
            try:
                parsed = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
                if parsed.tzinfo is None:
                    return parsed.replace(tzinfo=timezone.utc)
                return parsed
            except ValueError:
                logger.warning(
                    "[org_id:%s] Invalid queue created_at timestamp: %s",
                    state.get("org_id"),
                    timestamp,
                )
        return datetime.max.replace(tzinfo=timezone.utc)

    def _now(self) -> str:
        return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")

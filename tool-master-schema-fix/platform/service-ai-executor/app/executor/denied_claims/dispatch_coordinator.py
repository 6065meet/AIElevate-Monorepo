"""Dispatch coordination between executor and workflow for denied-claims."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import ExecutionRuntimeCoordinator
from library_ai_redis_client.models.runtime import ExecutionRuntimeRecord

from app.core.config import settings
from app.managers.workflow_manager import WorkflowManager

logger = setup_logging(__name__)

_TERMINAL_EXECUTION_STATUSES = {
    "success",
    "partial_success",
    "failed",
    "interrupted",
    "skipped",
}


class DispatchCoordinator:
    """Own runtime claims, workflow handoff, and release around denied-claims."""

    def __init__(
        self,
        runtime_coordinator: ExecutionRuntimeCoordinator,
        workflow_manager: WorkflowManager,
    ) -> None:
        """Initialize the denied-claims dispatch coordinator."""
        self._runtime = runtime_coordinator
        self._workflow_manager = workflow_manager

    async def claim_ready_runtime(
        self,
        connection: dict[str, Any],
        *,
        trigger_source: str,
    ) -> ExecutionRuntimeRecord | None:
        """Create the shared queued runtime record for one ready org."""
        org_id = str(connection["org_id"])
        claim = await self._runtime.claim_queued(
            org_id,
            owner_service="executor",
            owner_instance_id=settings.SERVICE_NAME,
            connection_id=str(connection["connection_id"]),
            trigger_source=trigger_source,
            queued_at=datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            metadata={
                "is_notes": bool(connection.get("is_notes", False)),
                "frequency": connection.get("frequency"),
                "last_processed_at": connection.get("last_processed_at"),
            },
        )
        if not claim.accepted or claim.record is None:
            logger.info(
                "[org_id:%s] Runtime queued claim rejected: reason=%s "
                "trigger_source=%s",
                org_id,
                claim.reason,
                trigger_source,
            )
            return None
        logger.info(
            "[org_id:%s] Runtime queued claim accepted: connection_id=%s "
            "trigger_source=%s",
            org_id,
            connection["connection_id"],
            trigger_source,
        )
        return claim.record

    async def ensure_ready_runtime(
        self,
        connection: dict[str, Any],
        *,
        trigger_source: str,
    ) -> ExecutionRuntimeRecord | None:
        """Return or recreate queued runtime ownership for a ready queue item."""
        org_id = str(connection["org_id"])
        current = await self._runtime.get(org_id)
        if current is not None:
            if current.state == "queued" and current.owner_service == "executor":
                return current
            logger.info(
                "[org_id:%s] Ready runtime unavailable: state=%s owner_service=%s",
                org_id,
                current.state,
                current.owner_service,
            )
            return None
        return await self.claim_ready_runtime(
            connection,
            trigger_source=trigger_source,
        )

    async def dispatch_ready_connection(
        self,
        connection: dict[str, Any],
        *,
        redis_client,
    ):
        """Dispatch one already-validated denied-claims org to workflow."""
        return await self._workflow_manager.dispatch_ready_connection(
            connection,
            redis_client=redis_client,
        )

    async def release_executor_runtime(self, org_id: str) -> bool:
        """Release the executor-owned runtime record when it still owns the org."""
        record = await self._runtime.get(org_id)
        if record is not None and record.owner_service == "executor":
            released = await self._runtime.release(
                org_id,
                owner_token=record.owner_token,
            )
            logger.info(
                "[org_id:%s] Released executor-owned runtime record: released=%s",
                org_id,
                released,
            )
            return released
        logger.info(
            "[org_id:%s] Executor runtime release skipped: record_owner=%s",
            org_id,
            record.owner_service if record is not None else None,
        )
        return False

    async def release_runtime(self, org_id: str) -> bool:
        """Release any runtime record for one org using its current owner token."""
        record = await self._runtime.get(org_id)
        if record is None:
            logger.info("[org_id:%s] Runtime release skipped: no active record", org_id)
            return False
        released = await self._runtime.release(org_id, owner_token=record.owner_token)
        logger.info(
            "[org_id:%s] Released runtime record regardless of owner: released=%s "
            "owner_service=%s",
            org_id,
            released,
            record.owner_service,
        )
        return released

    async def list_executor_owned_runtime_org_ids(self) -> list[str]:
        """Return org IDs with runtime records still owned by executor."""
        records = await self._runtime.list_active_records()
        return sorted(
            record.subject_id
            for record in records
            if record.owner_service == "executor"
        )

    async def release_terminal_runtime_records(self, *, redis_client) -> list[str]:
        """Release runtime records whose exact workflow execution is terminal."""
        released_org_ids: list[str] = []
        records = await self._runtime.list_active_records()
        for record in records:
            if self._is_stale_executor_handoff(record):
                released = await self._runtime.release(
                    record.subject_id,
                    owner_token=record.owner_token,
                )
                if released:
                    released_org_ids.append(record.subject_id)
                    logger.info(
                        "[org_id:%s] Released stale denied-claims dispatch handoff "
                        "(dispatched_at=%s)",
                        record.subject_id,
                        record.dispatched_at,
                    )
                continue
            if record.state not in {"dispatched", "running"} or not record.execution_id:
                continue
            latest = (
                await self._workflow_manager.get_latest_denied_claims_execution_state(
                    record.subject_id,
                    redis_client=redis_client,
                    execution_id=record.execution_id,
                )
            )
            if (
                not latest
                or latest.get("workflow_status") not in _TERMINAL_EXECUTION_STATUSES
            ):
                continue
            released = await self._runtime.release(
                record.subject_id,
                owner_token=record.owner_token,
            )
            if not released:
                continue
            released_org_ids.append(record.subject_id)
            logger.info(
                "[org_id:%s] Released terminal denied-claims runtime record "
                "(execution_id=%s, status=%s)",
                record.subject_id,
                record.execution_id,
                latest.get("workflow_status"),
            )
        return released_org_ids

    def _is_stale_executor_handoff(self, record: ExecutionRuntimeRecord) -> bool:
        """Return whether an unclaimed executor dispatch exceeded its timeout."""
        if (
            record.state != "dispatched"
            or record.owner_service != "executor"
            or record.execution_id
            or not record.dispatched_at
        ):
            return False
        try:
            dispatched_at = datetime.fromisoformat(
                record.dispatched_at.replace("Z", "+00:00")
            )
        except ValueError:
            return False
        if dispatched_at.tzinfo is None:
            dispatched_at = dispatched_at.replace(tzinfo=timezone.utc)
        age_seconds = (datetime.now(timezone.utc) - dispatched_at).total_seconds()
        return age_seconds >= settings.DENIED_CLAIMS_DISPATCH_HANDOFF_TIMEOUT_SECONDS

    async def get_runtime_snapshot(self) -> dict[str, Any]:
        """Return the active denied-claims runtime coordination view."""
        records = await self._runtime.list_active_records()
        live_ids: list[str] = []
        active_ids: list[str] = []
        active_organizations: list[dict[str, Any]] = []
        counts_by_state: dict[str, int] = {}
        by_org: dict[str, dict[str, Any]] = {}
        organizations: list[dict[str, Any]] = []
        for record in records:
            org_state = {
                "state": record.state,
                "owner_service": record.owner_service,
                "owner_instance_id": record.owner_instance_id,
                "execution_id": record.execution_id,
                "connection_id": record.connection_id,
                "trigger_source": record.trigger_source,
                "queued_at": record.queued_at,
                "dispatched_at": record.dispatched_at,
                "running_at": record.running_at,
                "updated_at": record.updated_at,
                "metadata": record.metadata,
            }
            active_ids.append(record.subject_id)
            counts_by_state[record.state] = counts_by_state.get(record.state, 0) + 1
            active_organizations.append(
                {
                    "org_id": record.subject_id,
                    "execution_id": record.execution_id,
                    "state": record.state,
                    "connection_id": record.connection_id,
                    "owner_service": record.owner_service,
                    "updated_at": record.updated_at,
                }
            )
            if record.state == "queued":
                continue
            live_ids.append(record.subject_id)
            by_org[record.subject_id] = org_state
            organizations.append(
                {
                    "org_id": record.subject_id,
                    "execution_id": record.execution_id,
                    "state": record.state,
                    "connection_id": record.connection_id,
                }
            )
        return {
            "running_org_ids": sorted(live_ids),
            "organizations": sorted(organizations, key=lambda item: item["org_id"]),
            "monitored_orgs": by_org,
            "active": {
                "org_ids": sorted(active_ids),
                "count": len(active_ids),
                "counts_by_state": counts_by_state,
                "organizations": sorted(
                    active_organizations,
                    key=lambda item: item["org_id"],
                ),
            },
        }

    async def get_runtime_record(self, org_id: str) -> dict[str, Any] | None:
        """Return the active runtime record for one org when it is live."""
        record = await self._runtime.get(org_id)
        if record is None or record.state == "queued":
            return None
        return self._runtime_record_payload(record)

    async def get_active_runtime_record(self, org_id: str) -> dict[str, Any] | None:
        """Return any active runtime record for one org, including queued state."""
        record = await self._runtime.get(org_id)
        if record is None:
            return None
        return self._runtime_record_payload(record)

    def _runtime_record_payload(
        self,
        record: ExecutionRuntimeRecord,
    ) -> dict[str, Any]:
        """Convert one shared runtime record into an API-facing payload."""
        return {
            "org_id": record.subject_id,
            "state": record.state,
            "owner_service": record.owner_service,
            "owner_instance_id": record.owner_instance_id,
            "execution_id": record.execution_id,
            "connection_id": record.connection_id,
            "trigger_source": record.trigger_source,
            "queued_at": record.queued_at,
            "dispatched_at": record.dispatched_at,
            "running_at": record.running_at,
            "updated_at": record.updated_at,
            "metadata": record.metadata,
        }

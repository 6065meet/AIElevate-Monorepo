"""Status composition for denied-claims executor APIs."""

from __future__ import annotations


class DeniedClaimsStatusService:
    """Compose the operator-facing denied-claims status payload."""

    def __init__(
        self,
        *,
        sweep_history,
        ready_queue,
        dispatch_coordinator,
        workflow_manager,
        controls,
        capacity,
    ) -> None:
        """Initialize around the denied-claims domain services."""
        self._sweep_history = sweep_history
        self._ready_queue = ready_queue
        self._dispatch_coordinator = dispatch_coordinator
        self._workflow_manager = workflow_manager
        self._controls = controls
        self._capacity = capacity

    async def build_status(
        self,
        *,
        worker_enabled: bool,
        scheduler_enabled: bool,
    ) -> dict:
        """Return the compact denied-claims status response."""
        queue_snapshot = await self._ready_queue.get_queue_snapshot()
        running_snapshot = await self._dispatch_coordinator.get_runtime_snapshot()
        controls = await self._controls.snapshot()
        counts_by_state = running_snapshot["active"]["counts_by_state"]
        capacity = await self._capacity.snapshot(
            active_dispatches=(
                counts_by_state.get("dispatched", 0) + counts_by_state.get("running", 0)
            )
        )
        prerequisites = await self._workflow_manager.get_prerequisite_statuses(
            redis_client=self._ready_queue.redis_manager,
        )
        return {
            "worker_enabled": worker_enabled,
            "scheduler_enabled": scheduler_enabled,
            "controls": controls,
            "prerequisites": self._build_prerequisite_summary(prerequisites),
            "runtime": {
                "queue": {
                    "fresh_org_ids": queue_snapshot["queue"]["fresh_org_ids"],
                    "rerun_org_ids": queue_snapshot["queue"]["rerun_org_ids"],
                    "counts": queue_snapshot["queue"]["counts"],
                },
                "running": {
                    "org_ids": running_snapshot["running_org_ids"],
                    "organizations": running_snapshot["organizations"],
                },
                "active": running_snapshot["active"],
                "capacity": capacity,
                "dispatcher": self.build_dispatcher_summary(
                    worker_enabled=worker_enabled,
                    dispatch_enabled=bool(controls["dispatch_enabled"]),
                    available_slots=capacity["available_slots"],
                    queued_count=queue_snapshot["queue"]["counts"]["total"],
                ),
            },
        }

    async def build_sweep_details(self) -> dict:
        """Return the retained details for the last denied-claims sweep."""
        return await self._sweep_history.summary()

    async def build_prerequisite_summary(self) -> dict:
        """Return the compact prerequisite readiness summary."""
        prerequisites = await self._workflow_manager.get_prerequisite_statuses(
            redis_client=self._ready_queue.redis_manager,
        )
        return self._build_prerequisite_summary(prerequisites)

    async def build_prerequisite_details(self) -> dict:
        """Return the full prerequisite readiness details."""
        return await self._workflow_manager.get_prerequisite_statuses(
            redis_client=self._ready_queue.redis_manager,
        )

    def _build_prerequisite_summary(self, prerequisites: dict) -> dict:
        icd10_years = prerequisites.get("icd10", {})
        return {
            "build_corpus": {
                "ready": bool(prerequisites["build_corpus"]["ready"]),
            },
            "icd10": {
                "ready": bool(icd10_years)
                and all(
                    details.get("ready", False) for details in icd10_years.values()
                ),
            },
            "cms_coverage": {
                "ready": bool((prerequisites.get("cms_coverage") or {}).get("ready")),
            },
        }

    def build_dispatcher_summary(
        self,
        *,
        worker_enabled: bool,
        dispatch_enabled: bool,
        available_slots: int,
        queued_count: int,
    ) -> dict:
        """Return the operational dispatcher state and any blocking reasons."""
        blocked_reasons: list[str] = []
        if not worker_enabled:
            blocked_reasons.append("worker_not_running")
        if not dispatch_enabled:
            blocked_reasons.append("dispatch_disabled")
        if available_slots <= 0:
            blocked_reasons.append("capacity_exhausted")
        return {
            "worker_running": worker_enabled,
            "dispatch_enabled": dispatch_enabled,
            "can_dequeue": not blocked_reasons and queued_count > 0,
            "queued_count": queued_count,
            "blocked_reasons": blocked_reasons,
        }

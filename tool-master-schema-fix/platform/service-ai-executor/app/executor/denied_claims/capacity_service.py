"""Workflow-capacity accounting for denied-claims dispatch."""

from __future__ import annotations

from library_ai_redis_client import ExecutionRuntimeCoordinator


class DispatchCapacityService:
    """Report how many denied-claims workflow slots are currently free."""

    def __init__(
        self,
        runtime_coordinator: ExecutionRuntimeCoordinator,
        *,
        controls,
    ) -> None:
        """Initialize around the shared denied-claims runtime coordinator."""
        self._runtime = runtime_coordinator
        self._controls = controls

    async def active_dispatch_count(self) -> int:
        """Return the number of denied-claims runs already dispatched or running."""
        records = await self._runtime.list_active_records()
        return sum(1 for record in records if record.state in {"dispatched", "running"})

    async def available_slots(self) -> int:
        """Return how many denied-claims workflow slots are free right now."""
        active = await self.active_dispatch_count()
        return max(0, await self._controls.max_concurrent() - active)

    async def snapshot(self, *, active_dispatches: int | None = None) -> dict[str, int]:
        """Return the current capacity calculation without changing runtime state."""
        max_concurrent = await self._controls.max_concurrent()
        if active_dispatches is None:
            active_dispatches = await self.active_dispatch_count()
        return {
            "max_concurrent": max_concurrent,
            "active_dispatches": active_dispatches,
            "available_slots": max(0, max_concurrent - active_dispatches),
        }

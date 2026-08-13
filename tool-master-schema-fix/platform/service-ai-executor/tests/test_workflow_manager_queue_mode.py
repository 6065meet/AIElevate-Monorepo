from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.managers.workflow_manager import WorkflowManager


@pytest.fixture
def workflow_manager() -> WorkflowManager:
    WorkflowManager._instance = None
    WorkflowManager._initialized = False
    manager = WorkflowManager()
    manager.initialize = AsyncMock()
    manager._fetch_connections = AsyncMock(  # noqa: SLF001
        return_value=[{"org_id": "org-1", "connection_id": "conn-1"}]
    )
    manager._prerequisite_service = SimpleNamespace(
        run_prerequisite_sweep=AsyncMock(return_value=True),
        get_prerequisite_statuses=AsyncMock(return_value={"build_corpus": {}}),
    )
    manager._prerequisites = MagicMock(  # noqa: SLF001
        return_value=manager._prerequisite_service
    )
    return manager


@pytest.mark.asyncio
async def test_run_prerequisite_sweep_delegates(
    workflow_manager: WorkflowManager,
) -> None:
    phases: list[str] = []

    async def phase_callback(phase: str) -> None:
        phases.append(phase)

    started = await workflow_manager.run_prerequisite_sweep(
        phase_callback=phase_callback
    )

    assert started is True
    workflow_manager.initialize.assert_awaited_once()
    workflow_manager._prerequisite_service.run_prerequisite_sweep.assert_awaited_once_with(
        phase_callback=phase_callback
    )


@pytest.mark.asyncio
async def test_list_candidate_orgs_uses_existing_fetch_logic(
    workflow_manager: WorkflowManager,
) -> None:
    connections = await workflow_manager.list_candidate_orgs()

    assert connections == [{"org_id": "org-1", "connection_id": "conn-1"}]
    workflow_manager.initialize.assert_awaited_once()
    workflow_manager._fetch_connections.assert_awaited_once()  # noqa: SLF001


@pytest.mark.asyncio
async def test_get_prerequisite_statuses_delegates(
    workflow_manager: WorkflowManager,
) -> None:
    statuses = await workflow_manager.get_prerequisite_statuses()

    assert statuses == {"build_corpus": {}}
    workflow_manager.initialize.assert_awaited_once()
    workflow_manager._prerequisite_service.get_prerequisite_statuses.assert_awaited_once()

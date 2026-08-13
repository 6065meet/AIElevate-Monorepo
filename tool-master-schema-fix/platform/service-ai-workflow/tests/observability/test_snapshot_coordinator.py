"""Tests for SnapshotCoordinator.save_snapshot_from_exception."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from library_ai_executions import ExecutionContext

from app.execution.interrupt_controller import InterruptException
from app.observability.context import (
    component_outputs_var,
    pipeline_inputs_var,
    pipeline_state_var,
)
from app.observability.snapshots import SnapshotCoordinator


def _find_interrupt_in_chain(exc):
    seen = set()
    current = exc
    while current is not None:
        if id(current) in seen:
            break
        seen.add(id(current))
        if isinstance(current, InterruptException):
            return current
        current = current.__cause__ or current.__context__
    return None


@pytest.fixture
def context():
    """ExecutionContext for snapshot tests."""
    return ExecutionContext(
        execution_id="exec-001",
        organization_id="org-001",
        pipeline_name="denied_claims_remediation",
    )


@pytest.fixture
def snapshot_manager():
    """Mock SnapshotManager with a no-op create_snapshot."""
    mgr = MagicMock()
    mgr.create_snapshot = AsyncMock(return_value=(True, "snap-123"))
    return mgr


@pytest.fixture
def coordinator(snapshot_manager):
    """SnapshotCoordinator wired to the mock manager."""
    return SnapshotCoordinator(snapshot_manager)


@pytest.fixture(autouse=True)
def reset_context_vars():
    """Reset all ContextVars between tests."""
    t1 = pipeline_state_var.set({"completed": []})
    t2 = component_outputs_var.set({})
    t3 = pipeline_inputs_var.set({})
    yield
    pipeline_state_var.reset(t1)
    component_outputs_var.reset(t2)
    pipeline_inputs_var.reset(t3)


# ---------------------------------------------------------------------------
# Skip guard tests
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_skips_write_when_pipeline_inputs_empty(
    coordinator, context, snapshot_manager
):
    """No write when pipeline_inputs is empty — it is the only resumability gate."""
    pipeline_inputs_var.set({})

    exc = InterruptException("interrupt")
    await coordinator.save_snapshot_from_exception(
        exception=exc,
        context=context,
        component_name=None,
        error_dict={"message": "interrupt"},
        find_interrupt_in_chain=_find_interrupt_in_chain,
    )

    snapshot_manager.create_snapshot.assert_not_called()


@pytest.mark.asyncio
async def test_writes_snapshot_when_pipeline_inputs_captured(
    coordinator, context, snapshot_manager
):
    """Writes snapshot when pipeline_inputs set, even with no completed components."""
    pipeline_state_var.set({"completed": []})
    component_outputs_var.set({})
    pipeline_inputs_var.set({"org_id": "org-001", "connection_id": "conn-abc"})

    exc = InterruptException("interrupt")
    await coordinator.save_snapshot_from_exception(
        exception=exc,
        context=context,
        component_name=None,
        error_dict={"message": "interrupt"},
        find_interrupt_in_chain=_find_interrupt_in_chain,
    )

    snapshot_manager.create_snapshot.assert_awaited_once()
    call_kwargs = snapshot_manager.create_snapshot.call_args.kwargs
    assert call_kwargs["pipeline_inputs"] == {
        "org_id": "org-001",
        "connection_id": "conn-abc",
    }
    assert call_kwargs["completed_components"] == []
    assert call_kwargs["resumable"] is True


@pytest.mark.asyncio
async def test_writes_snapshot_when_components_completed(
    coordinator, context, snapshot_manager
):
    """Writes snapshot when completed components exist (behaviour preserved)."""
    pipeline_state_var.set({"completed": ["phase1_component"]})
    component_outputs_var.set({"phase1_component": {"result": "ok"}})
    pipeline_inputs_var.set({"org_id": "org-001"})

    exc = InterruptException("interrupt")
    await coordinator.save_snapshot_from_exception(
        exception=exc,
        context=context,
        component_name="phase1_component",
        error_dict={"message": "interrupt"},
        find_interrupt_in_chain=_find_interrupt_in_chain,
    )

    snapshot_manager.create_snapshot.assert_awaited_once()
    call_kwargs = snapshot_manager.create_snapshot.call_args.kwargs
    assert call_kwargs["completed_components"] == ["phase1_component"]
    assert call_kwargs["last_completed_component"] == "phase1_component"


@pytest.mark.asyncio
async def test_skips_write_for_non_interrupt_exception(
    coordinator, context, snapshot_manager
):
    """No write when the exception is not an InterruptException."""
    pipeline_inputs_var.set({"org_id": "org-001"})

    exc = RuntimeError("something went wrong")
    await coordinator.save_snapshot_from_exception(
        exception=exc,
        context=context,
        component_name=None,
        error_dict={"message": "error"},
        find_interrupt_in_chain=_find_interrupt_in_chain,
    )

    snapshot_manager.create_snapshot.assert_not_called()


@pytest.mark.asyncio
async def test_detects_interrupt_wrapped_in_chain(
    coordinator, context, snapshot_manager
):
    """Interrupt nested as __cause__ is still detected and triggers a snapshot write."""
    pipeline_inputs_var.set({"org_id": "org-001"})

    interrupt = InterruptException("rate limit hit")
    wrapper = RuntimeError("pipeline failed")
    wrapper.__cause__ = interrupt

    await coordinator.save_snapshot_from_exception(
        exception=wrapper,
        context=context,
        component_name=None,
        error_dict={"message": "pipeline failed"},
        find_interrupt_in_chain=_find_interrupt_in_chain,
    )

    snapshot_manager.create_snapshot.assert_awaited_once()


@pytest.mark.asyncio
async def test_skips_write_when_no_snapshot_manager(context):
    """No error raised when snapshot_manager is None."""
    coordinator = SnapshotCoordinator(snapshot_manager=None)
    pipeline_inputs_var.set({"org_id": "org-001"})

    exc = InterruptException("interrupt")
    # Should complete without raising
    await coordinator.save_snapshot_from_exception(
        exception=exc,
        context=context,
        component_name=None,
        error_dict={"message": "interrupt"},
        find_interrupt_in_chain=_find_interrupt_in_chain,
    )

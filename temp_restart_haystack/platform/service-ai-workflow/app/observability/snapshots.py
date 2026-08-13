"""Component completion tracking and interrupt snapshot persistence."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from library_ai_executions import ExecutionContext
from library_ai_logging.logging_config import setup_logging

from app.execution import InterruptException
from app.observability.context import (
    component_outputs_var as _component_outputs,
)
from app.observability.context import (
    component_visits_var as _component_visits,
)
from app.observability.context import (
    ordered_component_names_var as _ordered_component_names,
)
from app.observability.context import (
    pipeline_inputs_var as _pipeline_inputs,
)
from app.observability.context import (
    pipeline_state_var as _pipeline_state,
)
from app.observability.span import ExecutionSpan

if TYPE_CHECKING:
    from app.managers.snapshot_manager import SnapshotManager

logger = setup_logging()


class SnapshotCoordinator:
    """Track completed components and write interrupt snapshots when needed."""

    def __init__(self, snapshot_manager: SnapshotManager | None) -> None:
        """Initialize with an optional snapshot manager."""
        self._snapshot_manager = snapshot_manager

    def track_completed_component(
        self,
        component_name: str,
        span: ExecutionSpan,
    ) -> None:
        """Capture completed component ordering, visit counts, and outputs."""
        pipeline_state = _pipeline_state.get()
        if not pipeline_state:
            return

        pipeline_state["completed"].append(component_name)

        component_visits = _component_visits.get() or {}
        component_visits[component_name] = component_visits.get(component_name, 0) + 1
        _component_visits.set(component_visits)

        ordered_names = _ordered_component_names.get() or []
        if component_name not in ordered_names:
            ordered_names.append(component_name)
            _ordered_component_names.set(ordered_names)

        if span.tags:
            component_outputs = _component_outputs.get() or {}
            filtered_output = {
                key: value
                for key, value in span.tags.items()
                if not key.startswith("haystack.")
            }
            if filtered_output:
                component_outputs[component_name] = filtered_output
                _component_outputs.set(component_outputs)

    async def save_snapshot_from_exception(
        self,
        exception: Exception,
        context: ExecutionContext,
        component_name: str | None,
        error_dict: dict[str, str],
        find_interrupt_in_chain: Any,
    ) -> None:
        """Persist a resumable snapshot only for interrupt-triggered failures."""
        if not self._snapshot_manager:
            return

        interrupt_exc: InterruptException | None = (
            exception
            if isinstance(exception, InterruptException)
            else find_interrupt_in_chain(exception)
        )
        if not interrupt_exc:
            return

        try:
            component_outputs = _component_outputs.get() or {}
            pipeline_state = _pipeline_state.get() or {"completed": []}
            pipeline_inputs = _pipeline_inputs.get() or {}
            completed = pipeline_state.get("completed", [])

            if not completed and not component_outputs:
                logger.info(
                    "Skipping execution_snapshots write: interrupt fired before "
                    "any component completed — no resumable state",
                    execution_id=context.execution_id,
                )
                return

            logger.info(
                "Saving resumable execution snapshot",
                execution_id=context.execution_id,
                component_name=component_name,
                completed_components=completed,
            )

            success, snapshot_id = await self._snapshot_manager.create_snapshot(
                execution_id=context.execution_id,
                organization_id=context.organization_id,
                pipeline_name=context.pipeline_name,
                completed_components=completed,
                component_outputs=component_outputs,
                pipeline_inputs=pipeline_inputs,
                interrupt_reason=error_dict.get("message", "interrupt"),
                claim_id=context.claim_id,
                last_completed_component=completed[-1] if completed else None,
                resumable=True,
                haystack_native_snapshot=None,
            )

            if success:
                logger.info(
                    "Saved execution snapshot from exception",
                    execution_id=context.execution_id,
                    snapshot_id=snapshot_id,
                )
            else:
                logger.error(
                    "Failed to save snapshot from exception",
                    execution_id=context.execution_id,
                )

        except Exception as snapshot_error:
            logger.error(
                "Error saving snapshot from exception",
                execution_id=context.execution_id,
                error=str(snapshot_error),
                exc_info=True,
            )

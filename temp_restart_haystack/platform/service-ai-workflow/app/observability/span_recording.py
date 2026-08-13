"""Helpers for recording span success and failure outcomes."""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

from library_ai_executions import (
    ExecutionContext,
    ExecutionStatus,
    ExecutionStepStatus,
)
from library_ai_logging.logging_config import setup_logging

logger = setup_logging()


@dataclass(slots=True)
class SpanRecordingInfo:
    """Metadata needed to persist a traced span outcome."""

    execution_id: str
    operation_name: str
    step_uuid: str
    component_name: str | None
    component_description: str | None
    is_component_span: bool
    current_count: int


class SpanRecordingCoordinator:
    """Coordinate async span persistence while keeping tracer code thin."""

    def __init__(
        self,
        *,
        context: ExecutionContext,
        track_recording_task: Callable[[str, asyncio.Task], None],
        record_terminal_step: Callable[..., Awaitable[None]],
        append_errored_step: Callable[[str, str], dict[str, Any]],
        save_snapshot_from_exception: Callable[
            [Exception, ExecutionContext, str | None, dict[str, str]], Awaitable[None]
        ],
    ) -> None:
        """Initialize with the tracer-owned callbacks and shared state."""
        self._context = context
        self._track_recording_task = track_recording_task
        self._record_terminal_step = record_terminal_step
        self._append_errored_step = append_errored_step
        self._save_snapshot_from_exception = save_snapshot_from_exception

    def dispatch_recording(
        self,
        coro: Awaitable[None],
        *,
        action_label: str,
        operation_name: str,
    ) -> None:
        """Run a recording coroutine now or schedule it on the active loop."""
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            try:
                asyncio.run(coro)
            except Exception as error:
                logger.warning(
                    "Failed to record %s for %s: %s",
                    action_label,
                    operation_name,
                    error,
                    extra={"execution_id": self._context.execution_id},
                )
            return

        def _handle_task_result(task: asyncio.Task) -> None:
            try:
                task.result()
            except asyncio.CancelledError:
                return
            except Exception as error:
                logger.warning(
                    "Failed to record %s for %s: %s",
                    action_label,
                    operation_name,
                    error,
                    extra={"execution_id": self._context.execution_id},
                )

        try:
            task = loop.create_task(coro)
            if self._context.execution_id:
                self._track_recording_task(self._context.execution_id, task)
            task.add_done_callback(_handle_task_result)
        except Exception as error:
            if hasattr(coro, "close"):
                coro.close()
            logger.warning(
                "Failed to record %s for %s: %s",
                action_label,
                operation_name,
                error,
                extra={"execution_id": self._context.execution_id},
            )

    async def record_success(self, info: SpanRecordingInfo) -> None:
        """Persist a successful step immediately or into the Redis buffer."""
        await self._record_terminal_step(
            self._context,
            step_uuid=info.step_uuid,
            step_name=info.operation_name,
            status=ExecutionStepStatus.SUCCESS,
            component_name=info.component_name,
            component_description=info.component_description,
            execution_status=ExecutionStatus.RUNNING,
            last_component_name=info.component_name,
        )

    async def schedule_snapshot_save(
        self,
        *,
        exception: Exception,
        component_name: str | None,
        error_dict: dict[str, str],
    ) -> None:
        """Persist an interrupt snapshot for a failed span."""
        await self._save_snapshot_from_exception(
            exception, self._context, component_name, error_dict
        )

    async def record_failure(
        self,
        info: SpanRecordingInfo,
        *,
        error_dict: dict[str, str],
    ) -> None:
        """Persist a failed step and update the parent execution document."""
        final_component_name = info.component_name if info.is_component_span else None
        errors = self._append_errored_step(info.execution_id, info.step_uuid)
        await self._record_terminal_step(
            self._context,
            step_uuid=info.step_uuid,
            step_name=info.operation_name,
            status=ExecutionStepStatus.FAILED,
            error=error_dict,
            component_name=info.component_name,
            component_description=info.component_description,
            execution_status=ExecutionStatus.FAILED,
            last_component_name=final_component_name,
            errors=errors,
            force_execution_update=True,
        )

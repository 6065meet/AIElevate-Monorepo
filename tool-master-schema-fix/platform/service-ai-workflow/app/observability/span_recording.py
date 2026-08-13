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

from app.core.config import settings
from app.observability.context import get_llm_metrics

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
    has_parent_span: bool
    current_count: int
    started_at: str | None
    finished_at: str | None
    duration_ms: int | None
    parent_component_name: str | None
    parent_step_uuid: str | None
    should_record_timing: bool


class SpanRecordingCoordinator:
    """Coordinate async span persistence while keeping tracer code thin."""

    def __init__(
        self,
        *,
        context: ExecutionContext,
        track_recording_task: Callable[[str, asyncio.Task], None],
        record_terminal_step: Callable[..., Awaitable[None]],
        append_errored_step: Callable[[str, str], dict[str, Any]],
        set_final_status_hint: Callable[[str | None, ExecutionStatus], None],
        save_snapshot_from_exception: Callable[
            [Exception, ExecutionContext, str | None, dict[str, str]], Awaitable[None]
        ],
    ) -> None:
        """Initialize with the tracer-owned callbacks and shared state."""
        self._context = context
        self._track_recording_task = track_recording_task
        self._record_terminal_step = record_terminal_step
        self._append_errored_step = append_errored_step
        self._set_final_status_hint = set_final_status_hint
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
        extra_fields: dict[str, Any] | None = None
        if (
            info.should_record_timing
            and info.component_name
            and info.started_at
            and info.finished_at
        ):
            llm_metrics = get_llm_metrics()
            extra_fields = {
                "timing_scope": "pipeline_component",
                "started_at": info.started_at,
                "finished_at": info.finished_at,
                "duration_ms": info.duration_ms or 0,
                "llm": bool(llm_metrics.get("llm_calls", 0)),
                "llm_calls": int(llm_metrics.get("llm_calls", 0)),
                "llm_retry_count": int(llm_metrics.get("retry_count", 0)),
                "llm_retry_wait_seconds": float(
                    llm_metrics.get("retry_wait_seconds", 0.0)
                ),
                "parent_component": info.parent_component_name,
                "parent_step_uuid": info.parent_step_uuid,
                "environment": settings.AILEVATE_CUSTOMER_ENVIRONMENT,
            }
        await self._record_terminal_step(
            self._context,
            step_uuid=info.step_uuid,
            step_name=info.operation_name,
            status=ExecutionStepStatus.SUCCESS,
            component_name=info.component_name,
            component_description=info.component_description,
            execution_status=ExecutionStatus.RUNNING,
            last_component_name=info.component_name,
            extra_fields=extra_fields,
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
        is_interrupt: bool = False,
    ) -> None:
        """Persist a failed step and update the parent execution document."""
        final_component_name = info.component_name if info.is_component_span else None
        extra_fields: dict[str, Any] | None = None
        if (
            info.should_record_timing
            and info.component_name
            and info.started_at
            and info.finished_at
        ):
            llm_metrics = get_llm_metrics()
            extra_fields = {
                "timing_scope": "pipeline_component",
                "started_at": info.started_at,
                "finished_at": info.finished_at,
                "duration_ms": info.duration_ms or 0,
                "llm": bool(llm_metrics.get("llm_calls", 0)),
                "llm_calls": int(llm_metrics.get("llm_calls", 0)),
                "llm_retry_count": int(llm_metrics.get("retry_count", 0)),
                "llm_retry_wait_seconds": float(
                    llm_metrics.get("retry_wait_seconds", 0.0)
                ),
                "parent_component": info.parent_component_name,
                "parent_step_uuid": info.parent_step_uuid,
                "environment": settings.AILEVATE_CUSTOMER_ENVIRONMENT,
            }

        execution_status = (
            ExecutionStatus.INTERRUPTED
            if is_interrupt
            else (
                ExecutionStatus.RUNNING
                if info.is_component_span or info.has_parent_span
                else ExecutionStatus.RUNNING
            )
        )
        if not is_interrupt and not info.is_component_span and not info.has_parent_span:
            self._set_final_status_hint(info.execution_id, ExecutionStatus.FAILED)

        await self._record_terminal_step(
            self._context,
            step_uuid=info.step_uuid,
            step_name=info.operation_name,
            status=ExecutionStepStatus.FAILED,
            error=error_dict,
            component_name=info.component_name,
            component_description=info.component_description,
            execution_status=execution_status,
            last_component_name=final_component_name,
            force_execution_update=True,
            extra_fields=extra_fields,
        )

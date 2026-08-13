"""Background task registry and graceful shutdown helpers.

This module tracks fire-and-forget tasks started by API endpoints so the
lifespan shutdown path can request cooperative interrupts (when available)
and cancel remaining tasks before process exit.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
from typing import Any

from library_ai_logging.logging_config import setup_logging

logger = setup_logging()


@dataclass(slots=True)
class _TaskMeta:
    pipeline_name: str
    execution_id: str | None = None
    interruptible: bool = False


_TASKS: dict[asyncio.Task[Any], _TaskMeta] = {}
_TASKS_BY_EXECUTION_ID: dict[str, asyncio.Task[Any]] = {}


async def _persist_execution_status(
    *,
    execution_id: str,
    pipeline_name: str,
    status: Any,
) -> None:
    """Best-effort execution document status update for shutdown flows."""
    try:
        from library_ai_executions.core.config import EXECUTIONS_INDEX

        from app.observability import ExecutionContext
        from app.runtime.data_client_runtime import (
            get_data_client_instance,
            get_relational_data_client_instance,
        )
        from app.runtime.execution_recording import create_execution_recorder
        from app.services.feature_flag_service import use_relational_db

        data_client = get_data_client_instance()
        relational_client = get_relational_data_client_instance()
        if await use_relational_db():
            row = await get_relational_data_client_instance().get_row(
                "execution", execution_id
            )
            properties = dict(row.get("data") or {})
            properties = dict(properties.get("payload") or properties)
        else:
            doc = await data_client.get_doc_properties(EXECUTIONS_INDEX, execution_id)
            properties = doc.get("properties", {}) if isinstance(doc, dict) else {}

        execution_context = ExecutionContext(
            organization_id=str(properties.get("organization_id") or ""),
            pipeline_name=str(properties.get("pipeline_name") or pipeline_name),
            execution_id=execution_id,
            claim_id=properties.get("claim_id"),
            parent_execution_id=properties.get("parent_execution_id"),
            root_execution_id=properties.get("root_execution_id"),
        )
        recorder = await create_execution_recorder(
            execution_context,
            data_client=data_client,
            relational_client=relational_client,
        )
        await recorder.update_execution(
            last_step_id=str(properties.get("last_step_id") or ""),
            last_step_name=str(properties.get("last_step_name") or ""),
            nodes_passed=int(properties.get("nodes_passed") or 0),
            status=status,
            last_component_name=properties.get("last_component_name"),
            errors=properties.get("errors"),
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning(
            "Failed to persist execution status during shutdown",
            extra={
                "execution_id": execution_id,
                "pipeline_name": pipeline_name,
                "status": getattr(status, "value", str(status)),
                "error": str(exc),
            },
        )


def _prune_done_tasks() -> None:
    """Drop completed tasks from the registry."""
    for task in list(_TASKS):
        if task.done():
            meta = _TASKS.pop(task, None)
            if meta and meta.execution_id:
                mapped_task = _TASKS_BY_EXECUTION_ID.get(meta.execution_id)
                if mapped_task is task:
                    _TASKS_BY_EXECUTION_ID.pop(meta.execution_id, None)


def register_background_task(
    task: asyncio.Task[Any],
    *,
    pipeline_name: str,
    execution_id: str | None = None,
    interruptible: bool = False,
) -> None:
    """Register a background task for coordinated shutdown handling."""
    _prune_done_tasks()
    _TASKS[task] = _TaskMeta(
        pipeline_name=pipeline_name,
        execution_id=execution_id,
        interruptible=interruptible,
    )
    if execution_id:
        _TASKS_BY_EXECUTION_ID[execution_id] = task


def cancel_background_task(execution_id: str) -> bool:
    """Cancel a tracked background task by execution ID."""
    _prune_done_tasks()
    task = _TASKS_BY_EXECUTION_ID.get(execution_id)
    if task is None or task.done():
        return False

    task.cancel()
    return True


async def shutdown_background_tasks(
    *,
    redis_manager: Any | None,
    interrupt_reason: str = "service_shutdown",
    interrupt_grace_seconds: float = 3.0,
    cancel_wait_seconds: float = 15.0,
) -> None:
    """Best-effort shutdown for tracked background tasks.

    1. Request cooperative interrupt for tasks that expose execution_id.
    2. Wait briefly for cooperative exit.
    3. Cancel any remaining tasks and wait up to ``cancel_wait_seconds``.
    """
    active = [task for task in list(_TASKS) if not task.done()]
    if not active:
        _prune_done_tasks()
        return

    interrupt_requested = 0
    requested_execution_ids: set[str] = set()
    if redis_manager is not None:
        from app.execution import InterruptController
        from app.observability import ExecutionStatus

        controller = InterruptController(redis_client=redis_manager)
        for task in active:
            meta = _TASKS.get(task)
            if not meta or not meta.interruptible or not meta.execution_id:
                continue
            try:
                requested = await asyncio.to_thread(
                    controller.request_stop,
                    meta.execution_id,
                    interrupt_reason,
                )
                if requested:
                    interrupt_requested += 1
                    requested_execution_ids.add(meta.execution_id)
            except Exception as exc:  # noqa: BLE001
                logger.warning(
                    "Failed to request interrupt during shutdown",
                    extra={
                        "pipeline_name": meta.pipeline_name,
                        "execution_id": meta.execution_id,
                        "error": str(exc),
                    },
                )

        for task in active:
            meta = _TASKS.get(task)
            if not meta or not meta.execution_id:
                continue
            if meta.execution_id not in requested_execution_ids:
                continue
            await _persist_execution_status(
                execution_id=meta.execution_id,
                pipeline_name=meta.pipeline_name,
                status=ExecutionStatus.INTERRUPT_REQUESTED,
            )

    if interrupt_requested > 0:
        logger.info(
            "Requested cooperative interrupt for running background tasks",
            extra={"interrupt_requested": interrupt_requested},
        )
        await asyncio.sleep(interrupt_grace_seconds)

    remaining = [task for task in list(_TASKS) if not task.done()]
    if not remaining:
        return

    for task in remaining:
        task.cancel()

    try:
        await asyncio.wait_for(
            asyncio.gather(*remaining, return_exceptions=True),
            timeout=cancel_wait_seconds,
        )
    except asyncio.TimeoutError:
        still_running = sum(1 for task in remaining if not task.done())
        logger.warning(
            "Timed out waiting for background task cancellation",
            extra={"still_running": still_running},
        )
    finally:
        from app.observability import ExecutionStatus

        interrupted_execution_ids: set[str] = set()
        for task in remaining:
            meta = _TASKS.get(task)
            if not meta or not meta.interruptible or not meta.execution_id:
                continue
            if task.cancelled():
                interrupted_execution_ids.add(meta.execution_id)

        for task in list(_TASKS):
            meta = _TASKS.get(task)
            if not meta or not meta.interruptible or not meta.execution_id:
                continue
            if meta.execution_id in interrupted_execution_ids:
                await _persist_execution_status(
                    execution_id=meta.execution_id,
                    pipeline_name=meta.pipeline_name,
                    status=ExecutionStatus.INTERRUPTED,
                )

        _prune_done_tasks()

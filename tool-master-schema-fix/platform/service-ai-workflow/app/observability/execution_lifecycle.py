"""Execution lifecycle context manager for workflow tracing."""

from __future__ import annotations

import contextlib
from collections.abc import Iterator

import anyio
from haystack import tracing
from library_ai_executions import (
    ExecutionContext,
    ExecutionStatus,
)
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.observability.context import (
    component_outputs_var as _component_outputs,
)
from app.observability.context import (
    component_visits_var as _component_visits,
)
from app.observability.context import (
    interruption_enabled_var as _interruption_enabled,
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

logger = setup_logging()


async def _get_recorded_execution_status(execution_recorder) -> str | None:
    """Fetch the current persisted execution status, if available."""
    data_client = getattr(execution_recorder, "data_client", None)
    execution_id = getattr(
        getattr(execution_recorder, "context", None), "execution_id", None
    )
    if not data_client or not execution_id:
        return None
    try:
        response = await data_client.get_doc_properties("executions", execution_id)
        properties = (response or {}).get("properties", {})
        status = properties.get("status")
        return str(status) if status is not None else None
    except Exception as error:  # noqa: BLE001
        logger.warning(
            "Failed to read execution status before finalization: %s",
            error,
            extra={"execution_id": execution_id},
        )
        return None


async def _clear_pending_interrupt_signal(
    tracer_instance,
    execution_id: str | None,
) -> None:
    """Best-effort clear of the interrupt signal once execution terminates."""
    interrupt_controller = getattr(tracer_instance, "_interrupt_controller", None)
    if not interrupt_controller or not execution_id:
        return
    try:
        await anyio.to_thread.run_sync(
            interrupt_controller.clear_signal,
            execution_id,
        )
    except Exception as error:  # noqa: BLE001
        logger.warning(
            "Failed to clear interrupt signal for execution %s: %s",
            execution_id,
            error,
        )


@contextlib.asynccontextmanager
async def execution_context(
    context: ExecutionContext,
    inputs: dict | None = None,
    owner_id: str | None = None,
    lease_ttl: int | None = None,
    heartbeat_interval: float = 15.0,
) -> Iterator[str]:
    """Manage execution context, persistence, and optional interrupt ownership."""
    from app.execution.heartbeat import OwnershipHeartbeat
    from app.observability import haystack_tracer
    from app.observability.haystack_tracer import (
        HaystackExecutionTracer,
        _find_interrupt_in_chain,
    )

    if not isinstance(tracing.tracer.actual_tracer, HaystackExecutionTracer):
        raise RuntimeError(
            "HaystackExecutionTracer not set as global tracer. "
            "Call: haystack.tracing.enable_tracing(HaystackExecutionTracer()) "
            "at application startup."
        )

    tracer_instance: HaystackExecutionTracer = tracing.tracer.actual_tracer
    interrupt_controller = tracer_instance._interrupt_controller

    try:
        execution_id = await tracer_instance.initialize_execution(context)
        execution_recorder = await haystack_tracer.create_execution_recorder(
            context,
            data_client=tracer_instance._data_client,
        )
        try:
            await tracer_instance._set_running_state(context)
        except Exception as running_err:
            logger.warning(
                "Failed to set running-state key for execution %s: %s",
                context.execution_id,
                running_err,
            )
        await execution_recorder.update_execution(
            last_step_id="",
            last_step_name="",
            nodes_passed=0,
            status=ExecutionStatus.RUNNING,
        )

        interruption_enabled = False
        if interrupt_controller:
            flag_detail = (
                await haystack_tracer.feature_flag_service.get_variation_detail(
                    "release-ai-11224-allow-pipeline-interruption",
                    default=False,
                    service_name="service-ai-workflow",
                    environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
                    feature_area="pipelines",
                )
            )
            interruption_enabled = flag_detail["value"]

        _interruption_enabled.set(interruption_enabled)
        _component_outputs.set({})
        _pipeline_state.set({"completed": []})
        _component_visits.set({})
        _ordered_component_names.set([])
        tracer_instance._interrupt_snapshot_scheduled.discard(execution_id)

        explicit_inputs = (
            inputs if inputs is not None else getattr(context, "inputs", None)
        )
        _pipeline_inputs.set(
            explicit_inputs if isinstance(explicit_inputs, dict) else {}
        )

        if interruption_enabled and interrupt_controller and execution_id:
            try:
                await haystack_tracer.anyio.to_thread.run_sync(
                    interrupt_controller.clear_signal, execution_id
                )
            except Exception as clear_err:
                logger.warning(
                    "Failed to clear stale interrupt signal for execution %s: %s",
                    execution_id,
                    clear_err,
                )

        ownership_acquired = False
        heartbeat = None
        if interruption_enabled and interrupt_controller and owner_id and execution_id:
            try:
                ownership_acquired = await haystack_tracer.anyio.to_thread.run_sync(
                    interrupt_controller.acquire_ownership,
                    execution_id,
                    owner_id,
                    lease_ttl,
                )
                if ownership_acquired:
                    logger.info(
                        "Acquired ownership lease for execution %s",
                        execution_id,
                        extra={
                            "execution_id": execution_id,
                            "owner_id": owner_id,
                            "lease_ttl": lease_ttl,
                        },
                    )
                    heartbeat = OwnershipHeartbeat(
                        controller=interrupt_controller,
                        execution_id=execution_id,
                        owner_id=owner_id,
                        interval=heartbeat_interval,
                        lease_ttl=lease_ttl,
                    )
                    await heartbeat.start()
                else:
                    logger.warning(
                        "Failed to acquire ownership lease for execution %s",
                        execution_id,
                        extra={"execution_id": execution_id, "owner_id": owner_id},
                    )
            except Exception as error:
                logger.error(
                    "Error acquiring ownership lease: %s",
                    error,
                    extra={"execution_id": execution_id, "owner_id": owner_id},
                )

        token = HaystackExecutionTracer.set_context(context)

        try:
            yield execution_id
        except Exception as pipeline_error:
            HaystackExecutionTracer.reset_context(token)

            if heartbeat:
                try:
                    await heartbeat.stop()
                except Exception as error:
                    logger.error(
                        "Failed to stop heartbeat: %s",
                        error,
                        extra={"execution_id": execution_id},
                    )

            if ownership_acquired and interrupt_controller and execution_id:
                try:
                    await haystack_tracer.anyio.to_thread.run_sync(
                        interrupt_controller.release_ownership, execution_id
                    )
                    logger.info(
                        "Released ownership lease for execution %s",
                        execution_id,
                        extra={"execution_id": execution_id},
                    )
                except Exception as error:
                    logger.error(
                        "Failed to release ownership lease: %s",
                        error,
                        extra={"execution_id": execution_id},
                    )

            error_dict = {
                "type": type(pipeline_error).__name__,
                "message": str(pipeline_error),
            }

            try:
                if context.execution_id:
                    await tracer_instance._drain_pending_recording_tasks(
                        context.execution_id
                    )
                    await tracer_instance._flush_step_buffer(
                        execution_recorder, context.execution_id
                    )
                    try:
                        await tracer_instance.flush_component_timings(
                            context.execution_id
                        )
                    except Exception as timing_error:
                        logger.warning(
                            (
                                "Failed to flush component timings during "
                                "failure handling: %s"
                            ),
                            timing_error,
                            extra={"execution_id": context.execution_id},
                        )
                    await tracer_instance.flush_execution_updates(
                        execution_recorder, context.execution_id
                    )
                final_status = (
                    ExecutionStatus.INTERRUPTED
                    if _find_interrupt_in_chain(pipeline_error)
                    else ExecutionStatus.FAILED
                )
                await tracer_instance.finalize_execution(
                    execution_recorder,
                    context.execution_id,
                    final_status,
                )
                await _clear_pending_interrupt_signal(
                    tracer_instance, context.execution_id
                )
                await tracer_instance._clear_running_state(context)
                logger.error(
                    "Execution %s failed: %s",
                    context.execution_id,
                    error_dict,
                    extra={"execution_id": context.execution_id},
                )
            except Exception as error:
                logger.error("Failed to record execution failure: %s", error)

            raise
        else:
            HaystackExecutionTracer.reset_context(token)

            if heartbeat:
                try:
                    await heartbeat.stop()
                except Exception as error:
                    logger.error(
                        "Failed to stop heartbeat: %s",
                        error,
                        extra={"execution_id": execution_id},
                    )

            if ownership_acquired and interrupt_controller and execution_id:
                try:
                    await haystack_tracer.anyio.to_thread.run_sync(
                        interrupt_controller.release_ownership, execution_id
                    )
                    logger.info(
                        "Released ownership lease for execution %s",
                        execution_id,
                        extra={"execution_id": execution_id},
                    )
                except Exception as error:
                    logger.error(
                        "Failed to release ownership lease: %s",
                        error,
                        extra={"execution_id": execution_id},
                    )

            try:
                if context.execution_id:
                    await tracer_instance._drain_pending_recording_tasks(
                        context.execution_id
                    )
                    await tracer_instance._flush_step_buffer(
                        execution_recorder, context.execution_id
                    )
                    try:
                        await tracer_instance.flush_component_timings(
                            context.execution_id
                        )
                    except Exception as timing_error:
                        logger.warning(
                            (
                                "Failed to flush component timings during "
                                "execution shutdown: %s"
                            ),
                            timing_error,
                            extra={"execution_id": context.execution_id},
                        )
                    await tracer_instance.flush_execution_updates(
                        execution_recorder, context.execution_id
                    )
                has_errors = bool(
                    context.execution_id
                    and tracer_instance._errored_steps_by_execution.get(
                        context.execution_id
                    )
                )
                final_status_hint = tracer_instance.get_final_status_hint(
                    context.execution_id
                )
                persisted_status = await _get_recorded_execution_status(
                    execution_recorder
                )
                terminal_status = (
                    ExecutionStatus.INTERRUPTED
                    if persisted_status in {"interrupt_requested", "interrupted"}
                    else (
                        ExecutionStatus.FAILED
                        if (
                            persisted_status == "failed"
                            or final_status_hint == ExecutionStatus.FAILED
                        )
                        else (
                            ExecutionStatus.PARTIAL_SUCCESS
                            if (
                                persisted_status == "partial_success"
                                or final_status_hint == ExecutionStatus.PARTIAL_SUCCESS
                                or has_errors
                            )
                            else ExecutionStatus.SUCCESS
                        )
                    )
                )
                await tracer_instance.finalize_execution(
                    execution_recorder,
                    context.execution_id,
                    terminal_status,
                )
                await _clear_pending_interrupt_signal(
                    tracer_instance, context.execution_id
                )
                await tracer_instance._clear_running_state(context)
            except Exception as error:
                logger.error("Failed to end execution: %s", error)
        finally:
            try:
                await tracer_instance._clear_running_state(context)
            except Exception as clear_err:
                logger.warning(
                    "Failed to clear running-state key for execution %s: %s",
                    context.execution_id,
                    clear_err,
                )
            tracer_instance.clear_error_tracking(context.execution_id)

    except Exception as error:
        logger.error("Error in execution context: %s", error)
        raise

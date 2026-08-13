"""Checkpoint recording helpers for denied claims remediation phase 2."""

from __future__ import annotations

from dataclasses import dataclass
from uuid import uuid4

from library_ai_executions import (
    ExecutionContext,
    ExecutionRecorder,
    ExecutionStatus,
    ExecutionStepStatus,
)
from library_ai_logging.logging_config import setup_logging

from app.observability.haystack_tracer import HaystackExecutionTracer

logger = setup_logging()


@dataclass
class Phase2CheckpointRecorder:
    """Record execution checkpoints for the paginated phase-2 workflow."""

    execution_id: str | None
    context: ExecutionContext | None
    execution_recorder: ExecutionRecorder | None
    base_nodes: int = 0
    checkpoint_count: int = 0

    @classmethod
    def from_current_context(
        cls,
        *,
        tracer_cls: type[HaystackExecutionTracer] = HaystackExecutionTracer,
        execution_recorder_cls: type[ExecutionRecorder] = ExecutionRecorder,
    ) -> Phase2CheckpointRecorder:
        """Build a recorder from the active execution tracing context."""
        context: ExecutionContext | None = tracer_cls.get_context()
        if not context:
            return cls(execution_id=None, context=None, execution_recorder=None)

        execution_id = context.execution_id
        execution_recorder = execution_recorder_cls(context) if execution_id else None
        base_nodes = 0

        if execution_id:
            try:
                from haystack import tracing

                tracer_instance = tracing.tracer.actual_tracer
                base_nodes = tracer_instance._step_counters.get(execution_id, 0)
            except Exception:
                base_nodes = 0

        return cls(
            execution_id=execution_id,
            context=context,
            execution_recorder=execution_recorder,
            base_nodes=base_nodes,
        )

    async def record(
        self,
        step_name: str,
        description: str,
        *,
        status: ExecutionStepStatus = ExecutionStepStatus.SUCCESS,
        error: dict[str, str] | None = None,
        error_count: int | None = None,
        execution_status: ExecutionStatus = ExecutionStatus.RUNNING,
    ) -> None:
        """Persist a phase-2 checkpoint if execution tracing is active."""
        if not self.execution_id or not self.execution_recorder:
            return

        try:
            self.checkpoint_count += 1
            step_uuid = str(uuid4())
            try:
                from haystack import tracing

                tracer_instance = tracing.tracer.actual_tracer
            except Exception:
                tracer_instance = None

            tracer_ready = (
                self.context is not None
                and isinstance(tracer_instance, HaystackExecutionTracer)
                and hasattr(self.context, "organization_id")
                and hasattr(self.context, "pipeline_name")
            )

            if tracer_ready:
                tracer_instance._step_counters[self.execution_id] = (
                    tracer_instance._step_counters.get(self.execution_id, 0) + 1
                )
                await tracer_instance.record_terminal_step(
                    self.context,
                    step_uuid=step_uuid,
                    step_name=step_name,
                    status=status,
                    error=error,
                    component_name="denied_claims_remediation_phase2",
                    component_description=description,
                    execution_status=execution_status,
                    last_component_name="denied_claims_remediation_phase2",
                    error_count=error_count,
                    force_execution_update=(status is not ExecutionStepStatus.SUCCESS),
                )
            else:
                await self.execution_recorder.record_step(
                    step_uuid=step_uuid,
                    step_name=step_name,
                    status=status,
                    error=error,
                    component_name="denied_claims_remediation_phase2",
                    component_description=description,
                )
                update_kwargs = {
                    "last_step_id": step_uuid,
                    "last_step_name": step_name,
                    "nodes_passed": self.base_nodes + self.checkpoint_count,
                    "status": execution_status,
                    "last_component_name": "denied_claims_remediation_phase2",
                }
                if status is ExecutionStepStatus.FAILED and error_count is not None:
                    update_kwargs["errors"] = {
                        "count": error_count,
                        "errored_steps": [step_uuid],
                    }
                await self.execution_recorder.update_execution(**update_kwargs)
        except Exception as checkpoint_err:
            logger.warning(
                "Failed recording phase2 execution checkpoint: %s",
                checkpoint_err,
                extra={"execution_id": self.execution_id, "step_name": step_name},
            )

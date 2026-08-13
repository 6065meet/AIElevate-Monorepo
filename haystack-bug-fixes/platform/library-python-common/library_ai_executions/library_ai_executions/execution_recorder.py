"""Execution recorder for persisting Haystack pipeline traces to Elasticsearch."""

import typing
from dataclasses import dataclass
from datetime import UTC, datetime
from enum import Enum

from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_logging.logging_config import setup_logging

try:
    from pydantic_generated_models.execution import Execution
    from pydantic_generated_models.execution_step import ExecutionStep
except ModuleNotFoundError as e:
    if getattr(e, "name", "").startswith("pydantic_generated_models"):
        try:
            from pydantic_scripts.generate_pydantic_models import (
                main as generate_pydantic_models,
            )

            generate_pydantic_models()
            from pydantic_generated_models.execution import Execution
            from pydantic_generated_models.execution_step import ExecutionStep
        except Exception:
            raise
    else:
        raise

from library_ai_executions.core.config import EXECUTION_STEPS_INDEX, EXECUTIONS_INDEX

logger = setup_logging()


class ExecutionStatus(str, Enum):
    """Status of pipeline execution or step."""

    DISPATCHED = "dispatched"
    STARTED = "started"
    SUCCESS = "success"
    FAILED = "failed"
    SKIPPED = "skipped"


@dataclass
class ExecutionContext:
    """Encapsulates execution context to reduce parameter passing."""

    organization_id: str
    pipeline_name: str
    execution_id: str | None = None
    claim_id: str | None = None


class ExecutionRecorder:
    """Records Haystack pipeline execution traces to Elasticsearch indices."""

    def __init__(
        self,
        context: ExecutionContext,
        data_client: DataServiceClient | None = None,
    ) -> None:
        """Initialize the execution recorder.

        Args:
            context: ExecutionContext with organization, pipeline, and execution info.
            data_client: DataServiceClient instance. If None, creates a new one.

        """
        self.context = context
        self.data_client = data_client or DataServiceClient()

    async def start_execution(self) -> str:
        """Initialize execution recording.

        If execution_id already exists in context, this assumes the execution
        document was pre-created (e.g., by executor service for scheduled runs).
        In this case, we log a pipeline start step and update the document status.

        If no execution_id exists, creates a new execution document.

        Returns:
            The execution ID.

        Raises:
            ValueError: If execution_id provided but document doesn't exist.

        """
        # If execution_id already set in context, it was pre-created
        if self.context.execution_id:
            try:
                # Verify the document exists
                doc = await self.data_client.get_document(
                    EXECUTIONS_INDEX, self.context.execution_id
                )
                if not doc:
                    raise ValueError(
                        f"Execution document {self.context.execution_id} not found "
                        "in Elasticsearch, but execution_id was provided in context."
                    )

                # Update status to STARTED to indicate pipeline execution beginning
                await self.data_client.update_document(
                    EXECUTIONS_INDEX,
                    self.context.execution_id,
                    {"doc": {"status": ExecutionStatus.STARTED.value}},
                )

                logger.info(
                    f"Pipeline portion of execution {self.context.execution_id} "
                    "started (document pre-created by executor service)"
                )
                return self.context.execution_id

            except Exception as e:
                logger.error(
                    f"Failed to initialize pre-created execution document: {e}"
                )
                raise

        # No execution_id provided; create a new execution document
        execution = Execution(
            organization_id=self.context.organization_id,
            pipeline_name=self.context.pipeline_name,
            claim_id=self.context.claim_id,
            last_step_id="",
            nodes_passed=0,
            last_step_name="",
            status=ExecutionStatus.STARTED,
            start_time=datetime.now(UTC),
        )

        try:
            # Let Elasticsearch auto-generate the document ID
            result = await self.data_client.create_document(
                EXECUTIONS_INDEX, execution.model_dump(mode="json")
            )
            returned_id = result.get("doc_id", "")

            self.context.execution_id = returned_id
            logger.info(
                f"Created execution document: {returned_id} "
                f"for pipeline {self.context.pipeline_name}"
            )
            return returned_id
        except Exception as e:
            logger.error(f"Failed to create execution document: {e}")
            raise

    async def record_step_started(
        self,
        step_uuid: str,
        step_name: str,
        component_name: str | None = None,
        component_description: str | None = None,
        execution_status: str | None = None,
    ) -> str:
        """Record the start of a pipeline step.

        Args:
            step_uuid: Unique identifier for this step
            step_name: Name of the step/component
            component_name: Optional specific component name from Haystack tags

        Returns:
            Step document ID.

        """
        execution_status = (
            ExecutionStatus(execution_status)
            if execution_status
            else ExecutionStatus.STARTED
        )

        step = ExecutionStep(
            execution_id=self.context.execution_id or "",
            organization_id=self.context.organization_id,
            pipeline_name=self.context.pipeline_name,
            claim_id=self.context.claim_id,
            step_uuid=step_uuid,
            step_name=step_name,
            component_name=component_name,
            description=component_description,
            status=execution_status,
            timestamp=datetime.now(UTC),
        )

        try:
            result = await self.data_client.create_document(
                EXECUTION_STEPS_INDEX, step.model_dump(mode="json")
            )
            logger.info(
                f"Recorded step start: {step_name} in execution {self.context.execution_id}"  # noqa: E501
            )
            return result.get("_id") or result.get("doc_id", "")
        except Exception as e:
            logger.error(f"Failed to record step start for {step_name}: {e}")
            raise

    async def record_step_completed(  # noqa
        self,
        step_uuid: str,
        step_name: str,
        status: ExecutionStatus,
        error: dict | None = None,
        component_name: str | None = None,
        component_description: str | None = None,
    ) -> str:
        """Record the completion of a pipeline step.

        Args:
            step_uuid: Unique identifier for this step
            step_name: Name of the step/component
            status: Final status (success, failed, skipped)
            error: Optional error information dict with 'type' and 'message'
            component_name: Optional specific component name from Haystack tags

        Returns:
            Step document ID.

        """
        step_data = {
            "execution_id": self.context.execution_id or "",
            "organization_id": self.context.organization_id,
            "pipeline_name": self.context.pipeline_name,
            "claim_id": self.context.claim_id,
            "step_uuid": step_uuid,
            "step_name": step_name,
            "component_name": component_name,
            "description": component_description,
            "status": status.value,
            "timestamp": datetime.now(UTC).isoformat(),
        }

        if error:
            step_data["error"] = error

        try:
            result = await self.data_client.create_document(
                EXECUTION_STEPS_INDEX, step_data
            )
            logger.info(
                f"Recorded step {status.value}: {step_name} in execution {self.context.execution_id}"  # noqa: E501
            )
            return result.get("_id") or result.get("doc_id", "")
        except Exception as e:
            logger.error(f"Failed to record step completion for {step_name}: {e}")
            raise

    @typing.override
    async def update_execution(
        self,
        last_step_id: str,
        last_step_name: str,
        nodes_passed: int,
        status: ExecutionStatus | None = None,
        last_component_name: str | None = None,
        errors: dict | None = None,
    ) -> None:
        """Update the execution document with current state.

        Args:
            last_step_id: ID of the last executed step
            last_step_name: Name of the last executed step
            nodes_passed: Number of nodes traversed so far
            status: Current execution status. When None, the status field is
                not written to ES — only progress fields are updated. This
                prevents mid-pipeline updates from racing with end_execution().
            last_component_name: Name of the last executed component
            errors: Optional aggregated error metadata object.

        """
        update_data: dict = {
            "last_step_id": last_step_id,
            "last_step_name": last_step_name,
            "nodes_passed": nodes_passed,
        }

        if status is not None:
            update_data["status"] = status.value

        if last_component_name:
            update_data["last_component_name"] = last_component_name

        if errors:
            update_data["errors"] = errors

        if status in (ExecutionStatus.SUCCESS, ExecutionStatus.FAILED):
            update_data["end_time"] = datetime.now(UTC).isoformat()

        try:
            await self.data_client.update_document(
                EXECUTIONS_INDEX, self.context.execution_id or "", update_data
            )
            status_value = status.value if status is not None else "unchanged"
            logger.info(
                f"Updated execution {self.context.execution_id} with status {status_value}"  # noqa: E501
            )
        except Exception as e:
            logger.error(f"Failed to update execution {self.context.execution_id}: {e}")
            raise

    async def end_execution(
        self,
        status: ExecutionStatus,
        errors: dict | None = None,
    ) -> None:
        """Mark execution as complete.

        Args:
            status: Final execution status
            errors: Optional aggregated error metadata object.

        """
        update_data = {
            "status": status.value,
            "end_time": datetime.now(UTC).isoformat(),
        }

        if errors:
            update_data["errors"] = errors

        try:
            await self.data_client.update_document(
                EXECUTIONS_INDEX, self.context.execution_id or "", update_data
            )
            logger.info(
                f"Ended execution {self.context.execution_id} with status {status.value}"  # noqa: E501
            )
        except Exception as e:
            logger.error(f"Failed to end execution {self.context.execution_id}: {e}")
            raise

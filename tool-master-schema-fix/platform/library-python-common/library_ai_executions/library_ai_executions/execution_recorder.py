"""Execution recorder for persisting Haystack pipeline traces."""

import typing
from dataclasses import dataclass
from datetime import UTC, datetime
from enum import Enum
from typing import TYPE_CHECKING, Any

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

from library_ai_executions.execution_storage import (
    ElasticsearchExecutionStorage,
    ExecutionStorage,
    RelationalExecutionStorage,
)

if TYPE_CHECKING:
    from library_ai_relational_data_client import RelationalDataServiceClient

logger = setup_logging()


class ExecutionStatus(str, Enum):
    """Status of top-level pipeline execution."""

    QUEUED = "queued"
    STARTED = "started"
    RUNNING = "running"
    INTERRUPT_REQUESTED = "interrupt_requested"
    SUCCESS = "success"
    FAILED = "failed"
    INTERRUPTED = "interrupted"
    SKIPPED = "skipped"
    PARTIAL_SUCCESS = "partial_success"


class ExecutionStepStatus(str, Enum):
    """Terminal status of a pipeline step."""

    SUCCESS = "success"
    FAILED = "failed"
    SKIPPED = "skipped"


TERMINAL_STEP_STATUSES = {status.value for status in ExecutionStepStatus}


@dataclass
class ExecutionContext:
    """Encapsulates execution context to reduce parameter passing."""

    organization_id: str
    pipeline_name: str
    execution_id: str | None = None
    claim_id: str | None = None
    parent_execution_id: str | None = None
    root_execution_id: str | None = None


class ExecutionRecorder:
    """Records Haystack pipeline execution traces."""

    def __init__(
        self,
        context: ExecutionContext,
        data_client: DataServiceClient | None = None,
        relational_client: "RelationalDataServiceClient | None" = None,
        storage: ExecutionStorage | None = None,
    ) -> None:
        """Initialize the execution recorder.

        Args:
            context: ExecutionContext with organization, pipeline, and execution info.
            data_client: DataServiceClient instance. If None, creates a new one.
            relational_client: Optional relational-data client for PostgreSQL storage.
            storage: Optional explicit storage adapter.

        """
        self.context = context
        self.data_client = data_client or DataServiceClient()
        if storage is not None:
            self.storage = storage
        elif relational_client is not None:
            self.storage = RelationalExecutionStorage(relational_client)
        else:
            self.storage = ElasticsearchExecutionStorage(self.data_client)

    async def start_execution(
        self,
        initial_status: "ExecutionStatus" = ExecutionStatus.STARTED,
    ) -> str:
        """Initialize execution recording.

        If execution_id already exists in context, this assumes the execution
        document was pre-created (e.g., by executor service for scheduled runs).
        In this case, update the document status to RUNNING.

        If no execution_id exists, creates a new execution document with
        ``initial_status`` (defaults to STARTED for backwards compatibility;
        pass QUEUED when the executor pre-creates the doc before dispatching
        to service-ai-workflow so it won't be misread as actively running).

        Args:
            initial_status: Status to write on the newly created execution
                document.  Ignored when ``execution_id`` is already set.

        Returns:
            The execution ID.

        Raises:
            ValueError: If execution_id provided but document doesn't exist.

        """
        if self.context.execution_id:
            try:
                doc = await self.storage.get_execution(self.context.execution_id)
                if not doc:
                    raise ValueError(
                        f"Execution document {self.context.execution_id} not found "
                        "but execution_id was provided in context."
                    )

                await self.storage.update_execution(
                    self.context.execution_id,
                    {"doc": {"status": ExecutionStatus.RUNNING.value}},
                    refresh=False,
                )

                logger.info(
                    f"Execution {self.context.execution_id} moved to RUNNING "
                    "(document pre-created by executor service)"
                )
                return self.context.execution_id

            except Exception as e:
                logger.error(
                    f"Failed to initialize pre-created execution document: {e}"
                )
                raise

        execution = Execution(
            organization_id=self.context.organization_id,
            pipeline_name=self.context.pipeline_name,
            claim_id=self.context.claim_id,
            parent_execution_id=self.context.parent_execution_id,
            root_execution_id=self.context.root_execution_id,
            last_step_id="",
            nodes_passed=0,
            last_step_name="",
            status=initial_status,
            start_time=datetime.now(UTC),
        )

        try:
            returned_id = await self.storage.create_execution(
                execution.model_dump(mode="json"),
                refresh=False,
            )

            self.context.execution_id = returned_id
            logger.info(
                f"Created execution document: {returned_id} "
                f"for pipeline {self.context.pipeline_name}"
            )
            return returned_id
        except Exception as e:
            logger.error(f"Failed to create execution document: {e}")
            raise

    def _build_step_payload(  # noqa: PLR0913
        self,
        step_uuid: str,
        step_name: str,
        status: ExecutionStepStatus,
        error: dict[str, str] | None = None,
        component_name: str | None = None,
        component_description: str | None = None,
        timestamp: datetime | None = None,
    ) -> dict[str, Any]:
        """Build a single execution step document payload."""
        step_data: dict[str, Any] = {
            "execution_id": self.context.execution_id or "",
            "organization_id": self.context.organization_id,
            "pipeline_name": self.context.pipeline_name,
            "claim_id": self.context.claim_id,
            "step_uuid": step_uuid,
            "step_name": step_name,
            "component_name": component_name,
            "description": component_description,
            "status": status.value,
            "timestamp": (timestamp or datetime.now(UTC)).isoformat(),
        }

        if error:
            step_data["error"] = error

        return step_data

    @staticmethod
    def _is_terminal_step_status(status: Any) -> bool:
        """Return True when status is a terminal step status."""
        if isinstance(status, ExecutionStepStatus):
            return True
        return str(status) in TERMINAL_STEP_STATUSES

    async def record_step(  # noqa: PLR0913
        self,
        step_uuid: str,
        step_name: str,
        status: ExecutionStepStatus,
        error: dict[str, str] | None = None,
        component_name: str | None = None,
        component_description: str | None = None,
        timestamp: datetime | None = None,
        refresh: bool = False,
    ) -> str:
        """Record a single terminal step event."""
        step_data = self._build_step_payload(
            step_uuid=step_uuid,
            step_name=step_name,
            status=status,
            error=error,
            component_name=component_name,
            component_description=component_description,
            timestamp=timestamp,
        )

        try:
            step_id = await self.storage.create_step(step_data, refresh=refresh)
            logger.info(
                f"Recorded step {status.value}: {step_name} in execution "
                f"{self.context.execution_id}"
            )
            return step_id
        except Exception as e:
            logger.error(f"Failed to record step completion for {step_name}: {e}")
            raise

    async def record_steps(
        self,
        steps: dict[str, Any] | list[dict[str, Any]],
        refresh: bool = False,
    ) -> list[str]:
        """Record one or many terminal step events.

        Args:
            steps: Single step payload or list of payloads in execution_step shape.

        Returns:
            List of persisted step document IDs when available.

        """
        step_list = [steps] if isinstance(steps, dict) else list(steps)
        if not step_list:
            return []

        terminal_steps = []
        for step in step_list:
            if not self._is_terminal_step_status(step.get("status")):
                logger.warning(
                    "Dropping non-terminal execution step payload",
                    extra={
                        "execution_id": step.get("execution_id"),
                        "step_uuid": step.get("step_uuid"),
                        "status": step.get("status"),
                    },
                )
                continue
            terminal_steps.append(step)

        if not terminal_steps:
            return []

        validated_steps = [
            ExecutionStep.model_validate(step).model_dump(mode="json")
            for step in terminal_steps
        ]

        if len(validated_steps) == 1:
            doc_id = await self.storage.create_step(
                validated_steps[0],
                refresh=refresh,
            )
            return [doc_id] if doc_id else []

        step_ids = await self.storage.bulk_create_steps(
            validated_steps, refresh=refresh
        )
        logger.info(
            f"Bulk-recorded {len(validated_steps)} steps in execution "
            f"{self.context.execution_id}"
        )
        return step_ids

    @typing.override
    async def update_execution(
        self,
        last_step_id: str,
        last_step_name: str,
        nodes_passed: int,
        status: ExecutionStatus | None = None,
        last_component_name: str | None = None,
        errors: dict | None = None,
        refresh: bool = False,
    ) -> None:
        """Update the execution document with current state."""
        update_data: dict[str, Any] = {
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

        if status in (
            ExecutionStatus.SUCCESS,
            ExecutionStatus.FAILED,
            ExecutionStatus.INTERRUPTED,
            ExecutionStatus.SKIPPED,
            ExecutionStatus.PARTIAL_SUCCESS,
        ):
            update_data["end_time"] = datetime.now(UTC).isoformat()

        try:
            await self.storage.update_execution(
                self.context.execution_id or "",
                update_data,
                refresh=refresh,
            )
            status_value = status.value if status is not None else "unchanged"
            logger.info(
                "Updated execution %s with status %s",
                self.context.execution_id,
                status_value,
            )
        except Exception as e:
            logger.error(f"Failed to update execution {self.context.execution_id}: {e}")
            raise

    async def end_execution(
        self,
        status: ExecutionStatus,
        errors: dict | None = None,
        refresh: bool = False,
    ) -> None:
        """Mark execution as complete."""
        update_data: dict[str, Any] = {
            "status": status.value,
            "end_time": datetime.now(UTC).isoformat(),
        }

        if errors:
            update_data["errors"] = errors

        try:
            await self.storage.update_execution(
                self.context.execution_id or "",
                update_data,
                refresh=refresh,
            )
            logger.info(
                "Ended execution %s with status %s",
                self.context.execution_id,
                status.value,
            )
        except Exception as e:
            logger.error(f"Failed to end execution {self.context.execution_id}: {e}")
            raise

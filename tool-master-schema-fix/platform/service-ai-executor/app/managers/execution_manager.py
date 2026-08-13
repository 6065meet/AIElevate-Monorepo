"""Read-only execution retrieval logic for executor-owned GET endpoints."""

from __future__ import annotations

from fastapi import HTTPException, status
from httpx import HTTPStatusError
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions import ExecutionContext, ExecutionRecorder, ExecutionStatus
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import RedisManager, RedisUnavailableError
from library_ai_relational_data_client import RelationalDataServiceClient
from pydantic import ValidationError
from pydantic_generated_models.execution import Execution
from pydantic_generated_models.execution_step import ExecutionStep

from app.core.config import settings
from app.models.executions import (
    InterruptResponse,
    RestartResponse,
    ResumeResponse,
)
from app.services.backend import use_relational_db
from app.services.execution_repository import (
    ElasticsearchExecutionRepository,
    RelationalExecutionRepository,
)
from app.services.feature_flag_service import feature_flag_enabled

logger = setup_logging(__name__)


class ExecutionManager:
    """Handles read-only execution lookup operations."""

    def __init__(
        self,
        data_client: DataServiceClient,
        relational_client: RelationalDataServiceClient | None = None,
        redis_client: RedisManager | None = None,
    ):
        """Initialize the manager with shared service dependencies."""
        self.data_client = data_client
        self.relational_client = relational_client
        self.redis_client = redis_client
        self.logger = logger

    async def _use_relational_db(self) -> bool:
        """Use centralized switch for persistence."""
        return await use_relational_db()

    async def _repository(self):
        if await self._use_relational_db():
            if self.relational_client is None:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Relational data service is not configured.",
                )
            return RelationalExecutionRepository(self.relational_client)
        return ElasticsearchExecutionRepository(self.data_client)

    async def list_executions(
        self,
        *,
        page: int = 1,
        page_size: int = 100,
        sort_by: str = "start_time",
        sort_direction: str = "desc",
        size: int = 100,
    ) -> list[Execution]:
        """List all execution records."""
        try:
            repository = await self._repository()
            if isinstance(repository, RelationalExecutionRepository):
                rows = await repository.list_executions(
                    page=page,
                    page_size=page_size,
                    sort_by=sort_by,
                    sort_direction=sort_direction,
                )
            else:
                rows = await repository.list_executions(size=size)
            results: list[Execution] = []
            for source in rows:
                try:
                    results.append(Execution.model_validate(source))
                except Exception as err:
                    self.logger.warning(
                        "Failed to parse execution record, dropping",
                        error=str(err),
                        execution_id=source.get("id"),
                        status=source.get("status"),
                    )
            return results
        except HTTPException:
            raise
        except Exception as err:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(err),
            ) from err

    async def get_execution(self, execution_id: str) -> Execution:
        """Retrieve a single execution by ID."""
        try:
            repository = await self._repository()
            source = await repository.get_execution(execution_id)
            return Execution.model_validate(source)
        except HTTPStatusError as err:
            if err.response.status_code == 404:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Execution '{execution_id}' not found.",
                ) from err
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(err),
            ) from err
        except ValidationError as err:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Response parsing failed.",
            ) from err
        except Exception as err:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(err),
            ) from err

    async def get_latest_execution_for_org(self, org_id: str) -> Execution:
        """Return the most recent execution record for one organization."""
        try:
            repository = await self._repository()
            source = await repository.get_latest_execution_for_org(org_id)
            if source is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"No executions found for organization '{org_id}'.",
                )
            return Execution.model_validate(source)
        except HTTPException:
            raise
        except ValidationError as err:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Response parsing failed.",
            ) from err
        except Exception as err:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(err),
            ) from err

    async def list_execution_steps(
        self,
        execution_id: str,
        *,
        page: int = 1,
        page_size: int = 100,
        sort_by: str = "timestamp",
        sort_direction: str = "desc",
        size: int = 100,
    ) -> list[ExecutionStep]:
        """List all steps for a given execution."""
        try:
            repository = await self._repository()
            if isinstance(repository, RelationalExecutionRepository):
                rows = await repository.list_execution_steps(
                    execution_id,
                    page=page,
                    page_size=page_size,
                    sort_by=sort_by,
                    sort_direction=sort_direction,
                )
            else:
                rows = await repository.list_execution_steps(execution_id, size=size)
            results: list[ExecutionStep] = []
            for source in rows:
                try:
                    results.append(ExecutionStep.model_validate(source))
                except Exception as err:
                    self.logger.warning(
                        "Failed to parse execution step record, dropping",
                        error=str(err),
                        execution_id=source.get("execution_id"),
                        step_id=source.get("id"),
                        status=source.get("status"),
                    )
            return results
        except HTTPException:
            raise
        except Exception as err:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(err),
            ) from err

    async def list_execution_steps_by_claim(
        self,
        claim_id: str,
        *,
        page: int = 1,
        page_size: int = 100,
        sort_by: str = "timestamp",
        sort_direction: str = "desc",
        size: int = 100,
    ) -> list[ExecutionStep]:
        """List execution steps associated with a given claim ID."""
        try:
            repository = await self._repository()
            if isinstance(repository, RelationalExecutionRepository):
                rows = await repository.list_execution_steps_by_claim(
                    claim_id,
                    page=page,
                    page_size=page_size,
                    sort_by=sort_by,
                    sort_direction=sort_direction,
                )
            else:
                rows = await repository.list_execution_steps_by_claim(
                    claim_id,
                    size=size,
                )
            results: list[ExecutionStep] = []
            for source in rows:
                try:
                    results.append(ExecutionStep.model_validate(source))
                except Exception as err:
                    self.logger.warning(
                        "Failed to parse execution step record, dropping",
                        error=str(err),
                        execution_id=source.get("execution_id"),
                        step_id=source.get("id"),
                        status=source.get("status"),
                    )
            return results
        except HTTPException:
            raise
        except Exception as err:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(err),
            ) from err

    async def get_execution_step(
        self, execution_id: str, step_id: str
    ) -> ExecutionStep:
        """Retrieve a single execution step by ID."""
        try:
            repository = await self._repository()
            source = await repository.get_execution_step(step_id)
            step = ExecutionStep.model_validate(source)
            if step.execution_id != execution_id:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=(
                        f"Execution step '{step_id}' not found for execution "
                        f"'{execution_id}'."
                    ),
                )
            return step
        except HTTPStatusError as err:
            if err.response.status_code == 404:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Execution step '{step_id}' not found.",
                ) from err
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(err),
            ) from err
        except ValidationError as err:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Response parsing failed.",
            ) from err
        except HTTPException:
            raise
        except Exception as err:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(err),
            ) from err

    async def interrupt_execution(
        self,
        execution_id: str,
        requester: str = "api",
        reason: str = "manual",
        force: bool = False,
    ) -> InterruptResponse:
        """Request cooperative interruption for a running execution."""
        if not await feature_flag_enabled(settings.PIPELINE_INTERRUPTION_FEATURE_FLAG):
            self.logger.warning(
                "Interrupt endpoint disabled by feature flag",
                flag_key=settings.PIPELINE_INTERRUPTION_FEATURE_FLAG,
                execution_id=execution_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Pipeline interruption is not enabled in this environment. "
                    f"Feature flag '{settings.PIPELINE_INTERRUPTION_FEATURE_FLAG}' "
                    "is disabled."
                ),
            )

        if self.redis_client is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Redis unavailable for interrupt handling",
            )

        execution = await self.get_execution(execution_id)
        exec_status = getattr(execution.status, "value", execution.status)
        if exec_status != "running":
            self.logger.warning(
                "Cannot interrupt execution: not in running state",
                execution_id=execution_id,
                execution_status=str(exec_status),
            )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Cannot interrupt execution '{execution_id}' because it "
                    f"is in '{exec_status}' state, not 'running'."
                ),
            )

        try:
            success = await self.redis_client.client.set(
                f"interrupt:exec:{execution_id}",
                f"{requester}:{reason}",
                ex=settings.INTERRUPT_SIGNAL_TTL,
            )
        except RedisUnavailableError as err:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Redis unavailable: {err}",
            ) from err
        except Exception as err:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(err),
            ) from err

        if not success:
            self.logger.warning(
                "Failed to set interrupt signal",
                execution_id=execution_id,
                requester=requester,
            )
            return InterruptResponse(
                success=False,
                execution_id=execution_id,
                message=f"Failed to set interrupt signal for execution {execution_id}.",
            )

        recorder = ExecutionRecorder(
            ExecutionContext(
                organization_id=execution.organization_id,
                pipeline_name=execution.pipeline_name,
                execution_id=execution_id,
                claim_id=getattr(execution, "claim_id", None),
                parent_execution_id=getattr(execution, "parent_execution_id", None),
                root_execution_id=getattr(execution, "root_execution_id", None),
            ),
            data_client=self.data_client,
            relational_client=(
                self.relational_client if await self._use_relational_db() else None
            ),
        )
        await recorder.update_execution(
            last_step_id=execution.last_step_id,
            last_step_name=execution.last_step_name,
            nodes_passed=execution.nodes_passed,
            status=ExecutionStatus.INTERRUPT_REQUESTED,
            last_component_name=getattr(execution, "last_component_name", None),
            errors=execution.model_dump(mode="json").get("errors"),
        )

        if force:
            self.logger.info(
                "Force interrupt requested; cooperative Redis signal set",
                execution_id=execution_id,
                requester=requester,
                reason=reason,
            )
            message = (
                f"Force interrupt requested for execution {execution_id}. "
                "Cooperative interrupt signal set; workflow will stop at the next "
                "safe checkpoint."
            )
        else:
            self.logger.info(
                "Interrupt signal set via executor API",
                execution_id=execution_id,
                requester=requester,
                reason=reason,
            )
            message = (
                f"Interrupt signal set for execution {execution_id}. "
                "The execution will stop at the next safe checkpoint."
            )

        return InterruptResponse(
            success=True,
            execution_id=execution_id,
            message=message,
        )

    async def resume_execution(
        self,
        execution_id: str,
        force: bool = False,
        requester: str = "api",
    ) -> ResumeResponse:
        """Resume execution via workflow service."""
        execution = await self.get_execution(execution_id)
        org_id = execution.organization_id

        from app.managers.workflow_manager import workflow_manager

        await workflow_manager.initialize(redis_client=self.redis_client)

        from datetime import datetime, timezone

        if workflow_manager.runtime_coordinator is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Runtime coordinator unavailable",
            )

        # Seed a fresh queued record so mark_dispatched can transition it.
        # After an interrupt the workflow service releases the runtime record,
        # so there is nothing for mark_dispatched to find unless we create one.
        connection_id = getattr(execution, "connection_id", None) or "resume"
        queued = await workflow_manager.runtime_coordinator.claim_queued(
            org_id,
            owner_service="executor",
            owner_instance_id=settings.SERVICE_NAME,
            connection_id=connection_id,
            trigger_source="executor",
            queued_at=datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        )
        if not queued.accepted or queued.record is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Execution cannot be resumed: already active ({queued.reason})"
                ),
            )

        dispatch = await workflow_manager.runtime_coordinator.mark_dispatched(
            org_id,
            owner_service="executor",
            owner_instance_id=settings.SERVICE_NAME,
            connection_id=connection_id,
            trigger_source="executor",
            dispatched_at=datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        )
        if not dispatch.accepted or dispatch.record is None:
            await workflow_manager.runtime_coordinator.release(
                org_id, owner_token=queued.record.owner_token
            )
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Execution cannot be resumed: {dispatch.reason}",
            )

        request_body = {
            "execution_id": execution_id,
            "force": force,
            "requester": requester,
            "org_id": org_id,
            "executor_handoff_token": dispatch.record.owner_token,
        }

        response = await workflow_manager.api_client.post(
            "/api/v1/executions/resume", data=request_body
        )

        if response.status_code != 200:
            await workflow_manager.runtime_coordinator.release(
                org_id, owner_token=dispatch.record.owner_token
            )
            try:
                detail = response.json().get("detail", response.text)
            except Exception:
                detail = response.text
            raise HTTPException(
                status_code=response.status_code,
                detail=detail,
            )

        return ResumeResponse(**response.json())

    async def restart_execution(
        self,
        execution_id: str,
    ) -> RestartResponse:
        """Restart execution via workflow service."""
        execution = await self.get_execution(execution_id)
        org_id = execution.organization_id

        from app.managers.workflow_manager import workflow_manager

        await workflow_manager.initialize(redis_client=self.redis_client)

        from datetime import datetime, timezone

        if workflow_manager.runtime_coordinator is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Runtime coordinator unavailable",
            )

        # Seed a fresh queued record so mark_dispatched can transition it.
        # After a terminal execution the runtime record is released from Redis,
        # so there is nothing for mark_dispatched to find unless we create one.
        connection_id = getattr(execution, "connection_id", None) or "restart"
        queued = await workflow_manager.runtime_coordinator.claim_queued(
            org_id,
            owner_service="executor",
            owner_instance_id=settings.SERVICE_NAME,
            connection_id=connection_id,
            trigger_source="executor",
            queued_at=datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        )
        if not queued.accepted or queued.record is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Execution cannot be restarted: already active ({queued.reason})"
                ),
            )

        dispatch = await workflow_manager.runtime_coordinator.mark_dispatched(
            org_id,
            owner_service="executor",
            owner_instance_id=settings.SERVICE_NAME,
            connection_id=connection_id,
            trigger_source="executor",
            dispatched_at=datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        )
        if not dispatch.accepted or dispatch.record is None:
            await workflow_manager.runtime_coordinator.release(
                org_id, owner_token=queued.record.owner_token
            )
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Execution cannot be restarted: {dispatch.reason}",
            )

        request_body = {
            "execution_id": execution_id,
            "org_id": org_id,
            "executor_handoff_token": dispatch.record.owner_token,
        }

        response = await workflow_manager.api_client.post(
            f"/api/v1/executions/{execution_id}/restart", data=request_body
        )

        if response.status_code != 200:
            await workflow_manager.runtime_coordinator.release(
                org_id, owner_token=dispatch.record.owner_token
            )
            try:
                detail = response.json().get("detail", response.text)
            except Exception:
                detail = response.text
            raise HTTPException(
                status_code=response.status_code,
                detail=detail,
            )

        return RestartResponse(**response.json())

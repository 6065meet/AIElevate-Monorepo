"""Manager for execution-related business logic."""

import asyncio
import uuid

import anyio
from fastapi import HTTPException, status
from httpx import HTTPStatusError
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions import ExecutionContext, ExecutionStatus
from library_ai_executions.core.config import EXECUTION_STEPS_INDEX, EXECUTIONS_INDEX
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import RedisManager, RedisUnavailableError
from library_ai_relational_data_client import RelationalDataServiceClient
from pydantic import ValidationError
from pydantic_generated_models.execution import Execution
from pydantic_generated_models.execution_step import ExecutionStep

from app.core.config import settings
from app.execution.interrupt_controller import InterruptController
from app.managers.snapshot_manager import SnapshotManager, SnapshotRetrievalError
from app.models.executions import InterruptResponse, RestartResponse, ResumeResponse
from app.observability.haystack_tracer import HaystackExecutionTracer, execution_context
from app.pipelines.registry import get_pipeline
from app.runtime.background_tasks import (
    cancel_background_task,
    register_background_task,
)
from app.runtime.data_client_runtime import get_relational_data_client_instance
from app.runtime.execution_recording import create_execution_recorder
from app.services.feature_flag_service import feature_flag_service, use_relational_db

logger = setup_logging()


class ExecutionManager:
    """Handles execution management operations."""

    def __init__(
        self,
        redis_client: RedisManager | None = None,
        data_client: DataServiceClient | None = None,
        relational_client: RelationalDataServiceClient | None = None,
    ):
        """Initialize ExecutionManager.

        Args:
            redis_client: Redis client for interrupt signaling.
            data_client: Optional DataServiceClient for data retrieval and
                snapshot operations.
            relational_client: Optional RelationalDataServiceClient for relational
                execution and snapshot operations.

        """
        self.redis_client = redis_client
        self.data_client = data_client
        self.relational_client = relational_client
        self.snapshot_manager = (
            SnapshotManager(data_client, relational_client=relational_client)
            if data_client
            else None
        )
        self.logger = logger

    async def _use_relational_db(self) -> bool:
        """Centralised switch for persistence."""
        return await use_relational_db()

    def _relational_data_client(self) -> RelationalDataServiceClient:
        """Return the configured relational-data client."""
        return self.relational_client or get_relational_data_client_instance()

    @staticmethod
    def _row_payload(row: dict) -> dict:
        """Normalize a relational row or query item into a generated-model payload."""
        data = dict(row.get("data") or row)
        row_id = str(row.get("id") or data.get("id") or "")
        payload = dict(data.get("payload") or {})
        if not payload:
            payload = {k: v for k, v in data.items() if k != "payload"}
        if row_id:
            payload["id"] = row_id
        return payload

    def _parse_relational_steps(self, items: list[dict]) -> list[ExecutionStep]:
        """Parse relational execution-step rows, dropping malformed rows."""
        results: list[ExecutionStep] = []
        for item in items:
            source = self._row_payload(item)
            try:
                results.append(ExecutionStep.model_validate(source))
            except Exception as e:
                self.logger.warning(
                    "Failed to parse relational execution step record, dropping",
                    error=str(e),
                    execution_id=source.get("execution_id"),
                    step_id=source.get("id"),
                    status=source.get("status"),
                )
        return results

    async def _get_relational_execution_step(
        self, execution_id: str, step_id: str
    ) -> ExecutionStep:
        """Fetch an execution step by row ID or step UUID from relational-data."""
        try:
            uuid.UUID(step_id)
            row = await self._relational_data_client().get_row(
                "execution_step", step_id
            )
            return ExecutionStep.model_validate(self._row_payload(row))
        except ValueError:
            pass
        except HTTPStatusError as e:
            if e.response.status_code not in {404, 422}:
                raise

        response = await self._relational_data_client().query_table(
            "execution_step",
            filters=[
                {"field": "execution_id", "operator": "eq", "value": execution_id},
                {"field": "step_uuid", "operator": "eq", "value": step_id},
            ],
            page=1,
            page_size=1,
        )
        items = response.get("items", [])
        if not items:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Execution step '{step_id}' not found.",
            )
        return ExecutionStep.model_validate(self._row_payload(items[0]))

    async def list_executions(self) -> list[Execution]:
        """List all pipeline executions.

        Returns:
            List of Execution records. Records that fail to parse are dropped
            and logged as warnings.

        Raises:
            HTTPException: If the data service is unavailable.

        """
        if await self._use_relational_db():
            try:
                response = await self._relational_data_client().list_rows(
                    "execution", page=1, page_size=1000
                )
                results: list[Execution] = []
                for item in response.get("items", []):
                    try:
                        results.append(
                            Execution.model_validate(self._row_payload(item))
                        )
                    except Exception as e:
                        self.logger.warning(
                            "Failed to parse relational execution record, dropping",
                            error=str(e),
                            execution_id=item.get("id"),
                            status=item.get("status"),
                        )
                return results
            except Exception as e:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
                ) from e

        try:
            response = await self.data_client.search_docs(
                EXECUTIONS_INDEX,
                {"query": {"match_all": {}}, "size": 1000},
            )
            results: list[Execution] = []
            for hit in (response or {}).get("hits", {}).get("hits", []):
                try:
                    source = {**hit.get("_source", {}), "id": hit.get("_id")}
                    results.append(Execution.model_validate(source))
                except Exception as e:
                    self.logger.warning(
                        "Failed to parse execution record, dropping",
                        error=str(e),
                        execution_id=hit.get("_id"),
                        status=hit.get("_source", {}).get("status"),
                    )
            return results
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
            ) from e

    async def get_execution(self, execution_id: str) -> Execution:
        """Retrieve a single execution by ID.

        Args:
            execution_id: The unique identifier of the execution.

        Returns:
            The Execution record.

        Raises:
            HTTPException: 404 if not found, 500 if response parsing fails,
                          502 if the data service is unavailable.

        """
        if await self._use_relational_db():
            try:
                row = await self._relational_data_client().get_row(
                    "execution", execution_id
                )
                return Execution.model_validate(self._row_payload(row))
            except HTTPStatusError as e:
                if e.response.status_code in {404, 422}:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail=f"Execution '{execution_id}' not found.",
                    ) from e
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
                ) from e
            except ValidationError as e:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Response parsing failed.",
                ) from e
            except Exception as e:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
                ) from e

        try:
            response = await self.data_client.get_doc_properties(
                EXECUTIONS_INDEX, execution_id
            )
            properties = (response or {}).get("properties", {})
            if not properties:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Execution '{execution_id}' not found.",
                )
            source = {**properties, "id": execution_id}
            return Execution.model_validate(source)
        except HTTPStatusError as e:
            if e.response.status_code == 404:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Execution '{execution_id}' not found.",
                ) from e
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
            ) from e
        except ValidationError as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Response parsing failed.",
            ) from e
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
            ) from e

    async def list_execution_steps(self, execution_id: str) -> list[ExecutionStep]:
        """List all steps for a given execution.

        Args:
            execution_id: The unique identifier of the parent execution.

        Returns:
            List of ExecutionStep records. Records that fail to parse are
            dropped and logged as warnings.

        Raises:
            HTTPException: If the data service is unavailable.

        """
        if await self._use_relational_db():
            try:
                response = await self._relational_data_client().query_table(
                    "execution_step",
                    filters=[
                        {
                            "field": "execution_id",
                            "operator": "eq",
                            "value": execution_id,
                        }
                    ],
                    page=1,
                    page_size=1000,
                )
                return self._parse_relational_steps(response.get("items", []))
            except Exception as e:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
                ) from e

        try:
            response = await self.data_client.search_docs(
                EXECUTION_STEPS_INDEX,
                {
                    "query": {"term": {"execution_id.keyword": execution_id}},
                    "size": 1000,
                },
            )
            results: list[ExecutionStep] = []
            for hit in (response or {}).get("hits", {}).get("hits", []):
                source = {**hit.get("_source", {}), "id": hit.get("_id")}
                try:
                    results.append(ExecutionStep.model_validate(source))
                except Exception as e:
                    self.logger.warning(
                        "Failed to parse execution step record, dropping",
                        error=str(e),
                        execution_id=source.get("execution_id"),
                        step_id=source.get("id"),
                        status=source.get("status"),
                    )
            return results
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
            ) from e

    async def list_execution_steps_by_claim(self, claim_id: str) -> list[ExecutionStep]:
        """List all execution steps associated with a given claim ID.

        Results are sorted by timestamp in descending order. Records that fail
        to parse are dropped and logged as warnings.

        Args:
            claim_id: The claim identifier to filter execution steps by.

        Returns:
            List of ExecutionStep records sorted by timestamp descending.

        Raises:
            HTTPException: If the data service is unavailable.

        """
        if await self._use_relational_db():
            try:
                response = await self._relational_data_client().query_table(
                    "execution_step",
                    filters=[
                        {"field": "claim_id", "operator": "eq", "value": claim_id}
                    ],
                    order_by=[{"field": "timestamp", "direction": "desc"}],
                    page=1,
                    page_size=1000,
                )
                return self._parse_relational_steps(response.get("items", []))
            except Exception as e:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
                ) from e

        try:
            response = await self.data_client.search_docs(
                EXECUTION_STEPS_INDEX,
                {
                    "query": {"term": {"claim_id.keyword": claim_id}},
                    "sort": [{"timestamp": {"order": "desc"}}],
                    "size": 1000,
                },
            )
            results: list[ExecutionStep] = []
            for hit in (response or {}).get("hits", {}).get("hits", []):
                source = {**hit.get("_source", {}), "id": hit.get("_id")}
                try:
                    results.append(ExecutionStep.model_validate(source))
                except Exception as e:
                    self.logger.warning(
                        "Failed to parse execution step record, dropping",
                        error=str(e),
                        execution_id=source.get("execution_id"),
                        step_id=source.get("id"),
                        status=source.get("status"),
                    )
            return results
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
            ) from e

    async def get_execution_step(
        self, execution_id: str, step_id: str
    ) -> ExecutionStep:
        """Retrieve a single execution step by ID.

        Args:
            execution_id: The unique identifier of the parent execution.
            step_id: The document ID of the execution step.

        Returns:
            The ExecutionStep record.

        Raises:
            HTTPException: 404 if not found, 500 if response parsing fails,
                          502 if the data service is unavailable.

        """
        if await self._use_relational_db():
            try:
                step = await self._get_relational_execution_step(execution_id, step_id)
                if step.execution_id != execution_id:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail=(
                            f"Execution step '{step_id}' not found "
                            f"for execution '{execution_id}'."
                        ),
                    )
                return step
            except HTTPException:
                raise
            except Exception as e:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
                ) from e

        try:
            response = await self.data_client.get_doc_properties(
                EXECUTION_STEPS_INDEX, step_id
            )
            source = {**(response or {}).get("properties", {}), "id": step_id}
            step = ExecutionStep.model_validate(source)
            if step.execution_id != execution_id:
                detail = (
                    f"Execution step '{step_id}' not found "
                    f"for execution '{execution_id}'."
                )
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=detail,
                )
            return step
        except HTTPStatusError as e:
            if e.response.status_code == 404:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Execution step '{step_id}' not found.",
                ) from e
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
            ) from e
        except ValidationError as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Response parsing failed.",
            ) from e
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
            ) from e

    async def interrupt_execution(
        self,
        execution_id: str,
        requester: str = "api",
        reason: str = "manual",
        force: bool = False,
    ) -> InterruptResponse:
        """Interrupt a running pipeline execution.

        This method sets an interrupt signal in Redis that will be consumed
        by the running execution's tracer, causing it to stop at the next
        safe checkpoint (before the next component execution).

        Args:
            execution_id: Unique identifier of the execution to interrupt
            requester: Identifier of the entity requesting the interrupt
            reason: Reason for the interrupt request
            force: Cancel the tracked in-memory task immediately

        Returns:
            InterruptResponse indicating success or failure

        Raises:
            HTTPException: If feature flag is disabled, Redis is unavailable,
                          or operation fails

        """
        # Check feature flag before allowing interrupt functionality
        flag_detail = await feature_flag_service.get_variation_detail(
            "release-ai-11224-allow-pipeline-interruption",
            default=False,
            service_name="service-ai-workflow",
            environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
            feature_area="enable-interruption",
        )

        if not flag_detail["value"]:
            self.logger.warning(
                "Interrupt endpoint disabled by feature flag",
                flag_key="release-ai-11224-allow-pipeline-interruption",
                flag_reason=flag_detail.get("reason", {}).get("kind", "UNKNOWN"),
                execution_id=execution_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Pipeline interruption is not enabled in this environment. "
                    "Feature flag 'release-ai-11224-allow-pipeline-interruption' "
                    "is disabled."
                ),
            )

        try:
            execution = None
            # Fetch execution metadata when available so we can persist the
            # interrupt-requested status update. The stored execution status is
            # advisory only: some still-running workflows are incorrectly marked
            # failed, and we should still attempt to interrupt them.
            if self.data_client:
                try:
                    execution = await self.get_execution(execution_id)
                    exec_status = getattr(execution.status, "value", execution.status)
                    if exec_status != "running":
                        self.logger.warning(
                            "Cannot interrupt execution: not in running state",  # noqa: E501
                            execution_id=execution_id,
                            execution_status=str(exec_status),
                        )
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail=(
                                f"Cannot interrupt execution '{execution_id}' "
                                f"because it is in '{exec_status}' state, "
                                "not 'running'."
                            ),
                        )
                except HTTPException:
                    raise
                except Exception as e:
                    self.logger.warning(
                        "Failed to verify execution status before interrupt, "
                        "proceeding anyway",
                        execution_id=execution_id,
                        error=str(e),
                    )

            # Initialize interrupt controller
            controller = InterruptController(redis_client=self.redis_client)

            # Request interrupt (offload blocking I/O to threadpool)
            success = await anyio.to_thread.run_sync(
                controller.request_stop,
                execution_id,
                f"{requester}:{reason}",
            )

            if success:
                if force:
                    cancel_background_task(execution_id)

                if self.data_client and execution is not None:
                    execution_context = ExecutionContext(
                        organization_id=execution.organization_id,
                        pipeline_name=execution.pipeline_name,
                        execution_id=execution_id,
                        claim_id=getattr(execution, "claim_id", None),
                        parent_execution_id=getattr(
                            execution, "parent_execution_id", None
                        ),
                        root_execution_id=getattr(execution, "root_execution_id", None),
                    )
                    recorder = await create_execution_recorder(
                        execution_context,
                        data_client=self.data_client,
                        relational_client=self.relational_client,
                    )
                    await recorder.update_execution(
                        last_step_id=execution.last_step_id,
                        last_step_name=execution.last_step_name,
                        nodes_passed=execution.nodes_passed,
                        status=ExecutionStatus.INTERRUPT_REQUESTED,
                        last_component_name=getattr(
                            execution, "last_component_name", None
                        ),
                        errors=(
                            execution.model_dump(mode="json").get("errors")
                            if execution
                            else None
                        ),
                    )
                elif self.data_client:
                    self.logger.warning(
                        "Interrupt signal set but execution status could not be "
                        "persisted because the execution document was unavailable",
                        execution_id=execution_id,
                    )
                self.logger.info(
                    "Interrupt signal set via API",
                    execution_id=execution_id,
                    requester=requester,
                    reason=reason,
                )
                return InterruptResponse(
                    success=True,
                    execution_id=execution_id,
                    message=(
                        f"{'Force interrupt' if force else 'Interrupt'} signal set "
                        f"for execution {execution_id}. "
                        f"The execution will stop "
                        f"{'immediately.' if force else 'at the next safe checkpoint.'}"
                    ),
                )
            else:
                self.logger.warning(
                    "Failed to set interrupt signal",
                    execution_id=execution_id,
                    requester=requester,
                )
                return InterruptResponse(
                    success=False,
                    execution_id=execution_id,
                    message=(
                        f"Failed to set interrupt signal for execution "
                        f"{execution_id}. The execution may not be running."
                    ),
                )

        except HTTPException:
            raise
        except RedisUnavailableError as e:
            self.logger.error(
                "Redis connection failed for interrupt request",
                execution_id=execution_id,
                error=str(e),
            )
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Redis unavailable: {str(e)}",
            ) from e
        except Exception as e:
            self.logger.error(
                "Unexpected error processing interrupt request",
                execution_id=execution_id,
                error=str(e),
            )
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Internal server error: {str(e)}",
            ) from e

    async def resume_execution(
        self,
        execution_id: str,
        force: bool = False,
        requester: str = "api",
        org_id: str | None = None,
        executor_handoff_token: str | None = None,
    ) -> ResumeResponse:
        """Resume execution from a snapshot.

        Args:
            execution_id: Unique identifier of the execution to resume
            force: Force resume even if compatibility checks fail
            requester: Identifier of the entity requesting the resume
            org_id: Optional organization ID if provided by executor
            executor_handoff_token: Optional handoff token for runtime ownership

        Returns:
            ResumeResponse with resume status and new execution ID

        Raises:
            HTTPException: If feature flag is disabled, snapshot not found,
                          or operation fails

        """
        # Check feature flag
        flag_detail = await feature_flag_service.get_variation_detail(
            "release-ai-11224-allow-pipeline-interruption",
            default=False,
            service_name="service-ai-workflow",
            environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
            feature_area="enable-interruption",
        )

        if not flag_detail["value"]:
            self.logger.warning(
                "Resume endpoint disabled by feature flag",
                flag_key="release-ai-11224-allow-pipeline-interruption",
                execution_id=execution_id,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Pipeline resume is not enabled in this environment. "
                    "Feature flag 'release-ai-11224-allow-pipeline-interruption' "
                    "is disabled."
                ),
            )

        if not self.snapshot_manager or not self.data_client:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "Snapshot functionality is not available "
                    "(data client not initialized)"
                ),
            )

        try:
            # Retrieve the execution document to get the real organization_id.
            # This avoids a hard-coded placeholder and ensures the snapshot
            # lookup matches what was persisted during the interrupt.
            execution = await self.get_execution(execution_id)
            organization_id = org_id or execution.organization_id

            running_claim = None
            if executor_handoff_token:
                from datetime import datetime, timezone

                from app.runtime.denied_claims_runtime import (
                    get_denied_claims_runtime_coordinator,
                )
                runtime_coordinator = get_denied_claims_runtime_coordinator()
                running_claim = await runtime_coordinator.claim_running(
                    organization_id,
                    handoff_token=executor_handoff_token,
                    owner_service=settings.SERVICE_NAME,
                    owner_instance_id=settings.SERVICE_NAME,
                    execution_id=execution_id,
                    running_at=datetime.now(timezone.utc).isoformat().replace(
                        "+00:00", "Z"
                    ),
                )
                if not running_claim.accepted or running_claim.record is None:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail=(
                            "Execution is not available for resume "
                            f"({running_claim.reason})"
                        ),
                    )

            # Safety guard: resume only after an interrupt has fully settled.
            # If anything below raises before we launch the background task,
            # release the running_claim so the org is not stuck.
            try:
                exec_status = getattr(execution.status, "value", str(execution.status))
                if exec_status in {"running", "interrupt_requested"}:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail=(
                            f"Execution '{execution_id}' is currently {exec_status}. "
                            "Wait for it to finish interrupting before resuming."
                        ),
                    )

                try:
                    snapshot = await self.snapshot_manager.get_snapshot(
                        execution_id=execution_id,
                        organization_id=organization_id,
                    )
                except SnapshotRetrievalError as e:
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail=(
                            "Failed to retrieve execution snapshot "
                            "from the data service."
                        ),
                    ) from e

                if not snapshot:
                    self.logger.warning(
                        "Snapshot not found for resume",
                        execution_id=execution_id,
                        requester=requester,
                    )
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail=f"No snapshot found for execution {execution_id}",
                    )

                # Validate snapshot compatibility
                if not force:
                    (
                        is_valid,
                        error_msg,
                    ) = await self.snapshot_manager.validate_snapshot_compatibility(
                        snapshot
                    )

                    if not is_valid:
                        self.logger.warning(
                            "Snapshot validation failed",
                            execution_id=execution_id,
                            error=error_msg,
                        )
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail=f"Snapshot incompatible: {error_msg}",
                        )

                # Increment resume attempts
                await self.snapshot_manager.increment_resume_attempts(
                    execution_id, snapshot.organization_id
                )

                # Require pipeline inputs — without them we cannot replay the run.
                # Snapshots created before input capture was added will be empty here.
                pipeline_inputs = snapshot.pipeline_inputs
                if not pipeline_inputs:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                        detail=(
                            f"Snapshot for execution {execution_id} contains no "
                            "pipeline inputs. This snapshot was captured before input "
                            "recording was supported and cannot be resumed "
                            "automatically. Re-run the pipeline manually with the "
                            "original parameters."
                        ),
                    )

                # Create a fresh execution context for the resumed run.
                parent_execution_id = execution_id
                root_execution_id = (
                    getattr(execution, "root_execution_id", None) or execution_id
                )
                new_context = ExecutionContext(
                    organization_id=organization_id,
                    pipeline_name=snapshot.pipeline_name,
                    parent_execution_id=parent_execution_id,
                    root_execution_id=root_execution_id,
                )
                new_execution_id = await HaystackExecutionTracer().initialize_execution(
                    new_context
                )

                pipeline = await get_pipeline(snapshot.pipeline_name)

            except HTTPException:
                # Release the running claim if we claimed it but failed before
                # launching the background task, to avoid a stuck org.
                if running_claim is not None and running_claim.record is not None:
                    await runtime_coordinator.release(
                        organization_id,
                        owner_token=running_claim.record.owner_token,
                    )
                raise

            async def _run_resumed_pipeline() -> None:
                heartbeat_task = None
                if (
                    executor_handoff_token
                    and running_claim is not None
                    and running_claim.record
                ):
                    import asyncio
                    async def _heartbeat(owner_token: str) -> None:  # pragma: no cover
                        sleep_s = (
                            settings.DENIED_CLAIMS_RUNTIME_HEARTBEAT_INTERVAL_SECONDS
                        )
                        while True:
                            await asyncio.sleep(sleep_s)
                            if not await runtime_coordinator.heartbeat(
                                organization_id, owner_token=owner_token
                            ):
                                return
                    heartbeat_task = asyncio.create_task(
                        _heartbeat(running_claim.record.owner_token)
                    )
                try:
                    async with execution_context(new_context, inputs=pipeline_inputs):
                        result = await pipeline.run(**pipeline_inputs)
                        if result.get("status") == "failed":
                            raise RuntimeError(
                                result.get(
                                    "message",
                                    f"Resumed pipeline {new_execution_id} failed",
                                )
                            )
                finally:
                    if heartbeat_task:
                        heartbeat_task.cancel()
                        import contextlib
                        with contextlib.suppress(asyncio.CancelledError):
                            await heartbeat_task
                        await runtime_coordinator.release(
                            organization_id,
                            owner_token=running_claim.record.owner_token,
                        )

            task = asyncio.create_task(_run_resumed_pipeline())
            register_background_task(
                task,
                pipeline_name=snapshot.pipeline_name,
                execution_id=new_execution_id,
            )
            task.add_done_callback(
                lambda t: (
                    self.logger.error(
                        "Resumed pipeline failed",
                        extra={
                            "new_execution_id": new_execution_id,
                            "original_execution_id": execution_id,
                            "error": str(t.exception()),
                        },
                    )
                    if t.exception()
                    else None
                )
            )

            self.logger.info(
                "Resumed execution started",
                extra={
                    "original_execution_id": execution_id,
                    "new_execution_id": new_execution_id,
                    "pipeline_name": snapshot.pipeline_name,
                    "resumed_from_component": snapshot.last_completed_component,
                },
            )

            return ResumeResponse(
                success=True,
                execution_id=execution_id,
                new_execution_id=new_execution_id,
                parent_execution_id=parent_execution_id,
                root_execution_id=root_execution_id,
                resumed_from_component=snapshot.last_completed_component,
                message=(
                    f"Execution {execution_id} resumed as new execution "
                    f"{new_execution_id}. The pipeline will re-run from the "
                    "start with the original parameters; claims that were "
                    "already processed will be skipped automatically."
                ),
            )

        except HTTPException:
            raise
        except Exception as e:
            self.logger.error(
                "Unexpected error processing resume request",
                execution_id=execution_id,
                error=str(e),
                exc_info=True,
            )
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Internal server error: {str(e)}",
            ) from e

    async def get_execution_for_restart(self, execution_id: str) -> dict:
        """Fetch execution and its inputs for restart.

        Args:
            execution_id: Original execution ID

        Returns:
            Dict containing pipeline_name, organization_id, and pipeline_inputs

        """
        if not self.data_client:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Data client not initialized",
            )

        if await self._use_relational_db():
            response = await self._relational_data_client().query_table(
                "execution_snapshot",
                filters=[
                    {"field": "execution_id", "operator": "eq", "value": execution_id}
                ],
                order_by=[{"field": "snapshot_timestamp", "direction": "desc"}],
                page=1,
                page_size=1,
            )
            hits = response.get("items", [])
            if not hits:
                self.logger.warning(
                    "Execution snapshot not found for restart",
                    execution_id=execution_id,
                )
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"No execution snapshot found for execution {execution_id}",
                )
            snapshot = SnapshotManager._snapshot_payload_from_row(hits[0])
            return self._restart_snapshot_payload(execution_id, snapshot)

        query = {"query": {"match": {"execution_id": execution_id}}}

        snapshot_result = await self.data_client.search_docs(
            "execution_snapshots",
            query,
        )

        hits = snapshot_result.get("hits", {}).get("hits", [])
        if not hits:
            self.logger.warning(
                "Execution snapshot not found for restart",
                execution_id=execution_id,
            )
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"No execution snapshot found for execution {execution_id}",
            )

        snapshot = hits[0].get("_source", {})
        return self._restart_snapshot_payload(execution_id, snapshot)

    def _restart_snapshot_payload(self, execution_id: str, snapshot: dict) -> dict:
        """Validate and return restart metadata from a snapshot payload."""
        pipeline_name = snapshot.get("pipeline_name")
        organization_id = snapshot.get("organization_id")
        pipeline_inputs = snapshot.get("pipeline_inputs")

        if not pipeline_name or not organization_id:
            self.logger.error(
                "Execution snapshot missing required metadata",
                execution_id=execution_id,
                has_pipeline_name=bool(pipeline_name),
                has_org_id=bool(organization_id),
            )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Execution snapshot missing pipeline name or organization ID",
            )

        if not pipeline_inputs:
            self.logger.error(
                "Execution snapshot missing pipeline inputs",
                execution_id=execution_id,
            )
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=(
                    f"Execution {execution_id} cannot be restarted because "
                    "pipeline inputs are missing in the snapshot."
                ),
            )

        return {
            "pipeline_name": pipeline_name,
            "organization_id": organization_id,
            "pipeline_inputs": pipeline_inputs,
        }

    async def restart_execution(
        self,
        execution_id: str,
        org_id: str | None = None,
        executor_handoff_token: str | None = None,
    ) -> RestartResponse:
        """Restart a pipeline execution using captured pipeline inputs.

        Workflow:
        1. Retrieve original execution
        2. Validate pipeline inputs exist
        3. Apply optional input overrides
        4. Create a new execution context
        5. Initialize new execution record
        6. Launch pipeline in background
        """
        try:
            # Fetch the execution document to check status and extract lineage.
            if not self.data_client:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Data client not initialized",
                )
            original_execution = await self.get_execution(execution_id)

            # Safety guard: restart only after an interrupt has fully settled.
            exec_status = getattr(
                original_execution.status, "value", str(original_execution.status)
            )
            if exec_status in {"running", "interrupt_requested"}:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        f"Execution '{execution_id}' is currently {exec_status}. "
                        "Wait for it to finish interrupting before restarting."
                    ),
                )

            execution_snapshot = await self.get_execution_for_restart(
                execution_id=execution_id,
            )
            pipeline_name = execution_snapshot.get("pipeline_name")
            organization_id = org_id or execution_snapshot.get("organization_id")
            pipeline_inputs = execution_snapshot.get("pipeline_inputs")

            running_claim = None
            if executor_handoff_token:
                from datetime import datetime, timezone

                from app.runtime.denied_claims_runtime import (
                    get_denied_claims_runtime_coordinator,
                )
                runtime_coordinator = get_denied_claims_runtime_coordinator()
                running_claim = await runtime_coordinator.claim_running(
                    organization_id,
                    handoff_token=executor_handoff_token,
                    owner_service=settings.SERVICE_NAME,
                    owner_instance_id=settings.SERVICE_NAME,
                    execution_id=execution_id,
                    running_at=datetime.now(timezone.utc).isoformat().replace(
                        "+00:00", "Z"
                    ),
                )
                if not running_claim.accepted or running_claim.record is None:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail=(
                            "Execution is not available for restart "
                            f"({running_claim.reason})"
                        ),
                    )

            # If anything below raises before we launch the background task,
            # release the running_claim so the org is not stuck.
            try:
                self.logger.info(
                    "Starting pipeline restart",
                    execution_id=execution_id,
                    pipeline_name=pipeline_name,
                    organization_id=organization_id,
                )
                parent_execution_id = execution_id
                root_execution_id = (
                    getattr(original_execution, "root_execution_id", None)
                    or execution_id
                )
                new_context = ExecutionContext(
                    organization_id=organization_id,
                    pipeline_name=pipeline_name,
                    parent_execution_id=parent_execution_id,
                    root_execution_id=root_execution_id,
                )

                new_execution_id = await HaystackExecutionTracer().initialize_execution(
                    new_context
                )
                new_context.execution_id = new_execution_id
                try:
                    pipeline = await get_pipeline(pipeline_name)
                except KeyError as e:
                    self.logger.error(
                        "Pipeline not found in registry",
                        pipeline_name=pipeline_name,
                        new_execution_id=new_execution_id,
                        error=str(e),
                    )
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Pipeline '{pipeline_name}' not found in registry",
                    ) from e

            except HTTPException:
                # Release the running claim if we claimed it but failed before
                # launching the background task, to avoid a stuck org.
                if running_claim is not None and running_claim.record is not None:
                    await runtime_coordinator.release(
                        organization_id,
                        owner_token=running_claim.record.owner_token,
                    )
                raise

            async def _run_restart_pipeline() -> None:
                heartbeat_task = None
                if (
                    executor_handoff_token
                    and running_claim is not None
                    and running_claim.record
                ):
                    import asyncio
                    async def _heartbeat(owner_token: str) -> None:  # pragma: no cover
                        sleep_s = (
                            settings.DENIED_CLAIMS_RUNTIME_HEARTBEAT_INTERVAL_SECONDS
                        )
                        while True:
                            await asyncio.sleep(sleep_s)
                            if not await runtime_coordinator.heartbeat(
                                organization_id, owner_token=owner_token
                            ):
                                return
                    heartbeat_task = asyncio.create_task(
                        _heartbeat(running_claim.record.owner_token)
                    )
                try:
                    async with execution_context(new_context, inputs=pipeline_inputs):
                        result = await pipeline.run(**pipeline_inputs)
                        if result.get("status") == "failed":
                            raise RuntimeError(
                                result.get(
                                    "message",
                                    f"Restarted pipeline {new_execution_id} failed",
                                )
                            )
                finally:
                    if heartbeat_task:
                        heartbeat_task.cancel()
                        import contextlib
                        with contextlib.suppress(asyncio.CancelledError):
                            await heartbeat_task
                        await runtime_coordinator.release(
                            organization_id,
                            owner_token=running_claim.record.owner_token,
                        )

            task = asyncio.create_task(_run_restart_pipeline())
            register_background_task(
                task,
                pipeline_name=pipeline_name,
                execution_id=new_execution_id,
            )
            task.add_done_callback(
                lambda t: (
                    self.logger.error(
                        "Restarted pipeline failed",
                        extra={
                            "original_execution_id": execution_id,
                            "new_execution_id": new_execution_id,
                            "error": str(t.exception()),
                        },
                    )
                    if t.exception()
                    else None
                )
            )

            self.logger.info(
                "Pipeline restart initiated",
                original_execution_id=execution_id,
                new_execution_id=new_execution_id,
                pipeline_name=pipeline_name,
            )
            return RestartResponse(
                success=True,
                execution_id=execution_id,
                new_execution_id=new_execution_id,
                parent_execution_id=parent_execution_id,
                root_execution_id=root_execution_id,
                message=(
                    f"Execution {execution_id} restarted as new execution "
                    f"{new_execution_id}. The pipeline will re-run from the beginning "
                    f"using captured inputs."
                ),
            )

        except HTTPException:
            raise
        except Exception as e:
            self.logger.error(
                "Unexpected error processing restart request",
                execution_id=execution_id,
                error=str(e),
                exc_info=True,
            )
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Internal server error: {str(e)}",
            ) from e

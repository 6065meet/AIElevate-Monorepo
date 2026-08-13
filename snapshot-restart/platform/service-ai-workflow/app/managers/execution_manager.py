"""Manager for execution-related business logic."""

import asyncio
from uuid import uuid4

import anyio
from fastapi import HTTPException, status
from httpx import HTTPStatusError
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions import ExecutionContext
from library_ai_executions.core.config import EXECUTION_STEPS_INDEX, EXECUTIONS_INDEX
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import RedisManager, RedisUnavailableError
from pydantic import ValidationError
from pydantic_generated_models.execution import Execution
from pydantic_generated_models.execution_step import ExecutionStep

from app.core.config import settings
from app.execution.interrupt_controller import InterruptController
from app.managers.snapshot_manager import SnapshotManager
from app.models.executions import InterruptResponse, RestartResponse
from app.observability.haystack_tracer import (
    HaystackExecutionTracer,
    execution_context,
)
from app.pipelines.registry import get_pipeline
from app.services.feature_flag_service import feature_flag_service

logger = setup_logging()


class ExecutionManager:
    """Handles execution management operations."""

    def __init__(
        self,
        redis_client: RedisManager | None = None,
        data_client: DataServiceClient | None = None,
    ):
        """Initialize ExecutionManager.

        Args:
            redis_client: Redis client for interrupt signaling.
            data_client: DataServiceClient for data retrieval and snapshots.

        """
        self.redis_client = redis_client
        self.data_client = data_client
        self.snapshot_manager = (
            SnapshotManager(data_client) if data_client else None
        )
        self.logger = logger

    async def list_executions(self) -> list[Execution]:
        """List all pipeline executions.

        Returns:
            List of Execution records. Records that fail to parse are dropped
            and logged as warnings.

        Raises:
            HTTPException: If the data service is unavailable.

        """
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
        try:
            response = await self.data_client.get_doc_properties(
                EXECUTIONS_INDEX, execution_id
            )
            source = {**(response or {}).get("properties", {}), "id": execution_id}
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
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e)
            ) from e


    async def get_execution_for_restart(
        self,
        execution_id: str,
        requester: str,
    ) -> dict:
        """Retrieve execution data for restart from execution_snapshots index.

        Snapshots are used as the canonical source for pipeline replay metadata
        (pipeline name, organization, and original inputs), even though restart
        always runs the pipeline from the beginning.

        Args:
            execution_id: ID of execution to restart
            requester: Who requested the operation

        Returns:
            Dict with pipeline_name, organization_id, pipeline_inputs

        Raises:
            HTTPException: If snapshot not found or required data missing
        """
        query = {
            "query": {
                "match": {
                    "execution_id": execution_id
                }
            }
        }

        snapshot_result = await self.data_client.search_docs(
            "execution_snapshots",
            query,
        )

        hits = snapshot_result.get("hits", {}).get("hits", [])
        if not hits:
            self.logger.warning(
                "Execution snapshot not found for restart",
                execution_id=execution_id,
                requester=requester,
            )
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"No execution snapshot found for execution {execution_id}",
            )

        snapshot = hits[0].get("_source", {})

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
                detail=(
                    "Execution snapshot missing pipeline name or organization ID"
                ),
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
    ) -> InterruptResponse:
        """Interrupt a running pipeline execution.

        This method sets an interrupt signal in Redis that will be consumed
        by the running execution's tracer, causing it to stop at the next
        safe checkpoint (before the next component execution).

        Args:
            execution_id: Unique identifier of the execution to interrupt
            requester: Identifier of the entity requesting the interrupt
            reason: Reason for the interrupt request

        Returns:
            InterruptResponse indicating success or failure

        Raises:
            HTTPException: If feature flag is disabled, Redis is unavailable,
                          or operation fails

        """
        # Check feature flag before allowing interrupt functionality
        flag_detail = feature_flag_service.get_variation_detail(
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
            # Initialize interrupt controller
            controller = InterruptController(redis_client=self.redis_client)

            # Request interrupt (offload blocking I/O to threadpool)
            success = await anyio.to_thread.run_sync(
                controller.request_stop,
                execution_id,
                f"{requester}:{reason}",
            )

            if success:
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
                        f"Interrupt signal set for execution {execution_id}. "
                        "The execution will stop at the next safe checkpoint."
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


    async def _retrieve_original_execution(
        self, execution_id: str, requester: str
    ) -> dict:
        """Retrieve original execution from Elasticsearch.

        Args:
            execution_id: ID of execution to retrieve
            requester: Who requested the operation

        Returns:
            Original execution document

        Raises:
            HTTPException: If execution not found or metadata missing

        """
        query = {
            "query": {"match": {"_id": execution_id}},
            "size": 1,
            "sort": [{"start_time": {"order": "desc"}}],
        }

        execution_result = await self.data_client.search_docs(
            "executions",
            query,
        )

        hits = execution_result.get("hits", {}).get("hits", [])
        if not hits:
            self.logger.warning(
                "Original execution not found for restart",
                execution_id=execution_id,
                requester=requester,
            )
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"No execution found with ID {execution_id}",
            )

        original_execution = hits[0]["_source"]

        # Validate required metadata
        pipeline_name = original_execution.get("pipeline_name")
        organization_id = original_execution.get("organization_id")

        if not pipeline_name or not organization_id:
            self.logger.error(
                "Original execution missing required metadata",
                execution_id=execution_id,
                has_pipeline_name=bool(pipeline_name),
                has_org_id=bool(organization_id),
            )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Original execution missing pipeline name or organization ID"
                ),
            )

        return original_execution

    async def _create_restart_context(
        self,
        original_execution: dict,
        new_execution_id: str,
    ) -> ExecutionContext:
        """Create execution context for restart.

        Args:
            original_execution: Original execution document
            new_execution_id: New execution ID

        Returns:
            ExecutionContext for restart

        """
        return ExecutionContext(
            organization_id=original_execution.get("organization_id"),
            pipeline_name=original_execution.get("pipeline_name"),
            execution_id=new_execution_id,
            claim_id=original_execution.get("claim_id"),
        )

    async def _initialize_restart_execution(
        self,
        restart_context: ExecutionContext,
        original_execution_id: str,
        new_execution_id: str,
    ) -> None:
        """Initialize execution record for restart.

        Args:
            restart_context: Execution context for restart
            original_execution_id: Original execution ID
            new_execution_id: New execution ID

        """
        try:
            await HaystackExecutionTracer().initialize_execution(restart_context)
            self.logger.info(
                "Execution record created for restart",
                original_execution_id=original_execution_id,
                new_execution_id=new_execution_id,
                pipeline_name=restart_context.pipeline_name,
            )
        except Exception as e:
            self.logger.warning(
                "Failed to initialize execution record (non-blocking)",
                new_execution_id=new_execution_id,
                error=str(e),
            )

    async def _launch_restart_task(
        self,
        pipeline,
        restart_context: ExecutionContext,
        restart_inputs: dict,
        new_execution_id: str,
    ) -> None:
        """Launch background task to run restarted pipeline.

        Args:
            pipeline: Pipeline to execute
            restart_context: Execution context
            restart_inputs: Inputs for pipeline
            new_execution_id: New execution ID

        """

        async def _run_restarted_pipeline() -> None:
            """Run the restarted pipeline in the execution context."""
            try:
                async with execution_context(restart_context):
                    self.logger.info(
                        "Starting restarted pipeline execution",
                        new_execution_id=new_execution_id,
                        pipeline_name=restart_context.pipeline_name,
                    )
                    await pipeline.run(**restart_inputs)
                    self.logger.info(
                        "Restarted pipeline execution completed successfully",
                        new_execution_id=new_execution_id,
                        pipeline_name=restart_context.pipeline_name,
                    )
            except Exception as e:
                self.logger.error(
                    "Restarted pipeline execution failed",
                    new_execution_id=new_execution_id,
                    pipeline_name=restart_context.pipeline_name,
                    error=str(e),
                    exc_info=True,
                )

        task = asyncio.create_task(_run_restarted_pipeline())

        def _on_restart_task_done(t):
            if t.exception():
                self.logger.error(
                    "Restarted pipeline task failed",
                    new_execution_id=new_execution_id,
                    error=str(t.exception()),
                )

        task.add_done_callback(_on_restart_task_done)

    async def restart_execution(
        self,
        execution_id: str,
        force: bool | None,
        requester: str = "api",
    ) -> RestartResponse:
        """
        Restart a pipeline execution from the beginning using captured pipeline inputs.

        Workflow:
        1. Retrieve original execution
        2. Validate pipeline inputs exist
        3. Apply optional input overrides
        4. Create a new execution context
        5. Initialize new execution record
        6. Launch pipeline in background
        """

        try:
            # import pdb; pdb.set_trace()
            execution_snapshot = await self.get_execution_for_restart(
            execution_id=execution_id,
            requester=requester,)
            pipeline_name = execution_snapshot.get("pipeline_name")
            organization_id = execution_snapshot.get("organization_id")
            pipeline_inputs = execution_snapshot.get("pipeline_inputs")
            self.logger.info(
                "Starting pipeline restart",
                execution_id=execution_id,
                pipeline_name=pipeline_name,
                organization_id=organization_id,
                force = force,
                requester=requester,
            )
            new_context = ExecutionContext(
                organization_id=organization_id,
                pipeline_name=pipeline_name,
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
            async def _run_restart_pipeline() -> None:
                async with execution_context(new_context):
                    result = await pipeline.run(**pipeline_inputs)
                    if result.get("status") == "failed":
                        raise RuntimeError(
                            result.get(
                                "message",
                                f"Restarted pipeline {new_execution_id} failed",
                            )
                        )

            task = asyncio.create_task(_run_restart_pipeline())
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

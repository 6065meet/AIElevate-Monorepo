"""Manager for execution-related business logic."""

import asyncio
from uuid import uuid4

import anyio
from fastapi import HTTPException, status
from haystack.dataclasses.breakpoints import PipelineSnapshot
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions import ExecutionContext
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import RedisManager, RedisUnavailableError

from app.core.config import settings
from app.execution.interrupt_controller import InterruptController
from app.managers.snapshot_manager import SnapshotManager
from app.models.executions import InterruptResponse, ResumeResponse, RestartResponse
from app.observability.haystack_tracer import HaystackExecutionTracer, execution_context
from app.pipelines.registry import get_pipeline
from app.services.feature_flag_service import feature_flag_service

logger = setup_logging()


class ExecutionManager:
    """Handles execution management operations."""

    def __init__(
        self,
        redis_client: RedisManager,
        data_client: DataServiceClient | None = None,
    ):
        """Initialize ExecutionManager.

        Args:
            redis_client: Redis client instance for interrupt signaling
            data_client: Optional data client for snapshot operations

        """
        self.redis_client = redis_client
        self.data_client = data_client
        self.snapshot_manager = (
            SnapshotManager(data_client) if data_client else None
        )
        self.logger = logger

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

    async def _validate_restart_prerequisites(self) -> None:
        """Validate feature flag and data client availability.

        Raises:
            HTTPException: If feature flag disabled or data client unavailable
        """
        flag_detail = feature_flag_service.get_variation_detail(
            "release-ai-11224-allow-pipeline-restart",
            default=False,
            service_name="service-ai-workflow",
            environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
            feature_area="enable-restart",
        )

        if not flag_detail["value"]:
            self.logger.warning(
                "Restart endpoint disabled by feature flag",
                flag_key="release-ai-11224-allow-pipeline-restart",
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Pipeline restart is not enabled in this environment. "
                    "Feature flag 'release-ai-11224-allow-pipeline-restart' "
                    "is disabled."
                ),
            )

        if not self.data_client:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Data client is not available for restart operations",
            )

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
            "query": {"match": {"execution_id": execution_id}},
            "size": 1,
            "sort": [{"start_time": {"order": "desc"}}],
        }

        execution_result = await anyio.to_thread.run_sync(
            self.data_client.search_docs,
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
        input_overrides: dict | None = None,
        requester: str = "api",
    ) -> RestartResponse:
        """Restart a pipeline execution from the beginning with fresh inputs.

        This method orchestrates the restart process by:
        1. Validating prerequisites (feature flag, data client)
        2. Retrieving the original execution
        3. Creating a new execution context
        4. Initializing the execution record
        5. Launching the pipeline in a background task

        Args:
            execution_id: Unique identifier of the execution to restart
            input_overrides: Optional input overrides to use instead of original
            requester: Identifier of the entity requesting the restart

        Returns:
            RestartResponse with new execution_id and status

        Raises:
            HTTPException: If feature flag is disabled, execution not found,
                          or operation fails
        """
        try:
            # Validate prerequisites
            await self._validate_restart_prerequisites()

            # Retrieve original execution
            original_execution = await self._retrieve_original_execution(
                execution_id, requester
            )

            original_inputs = original_execution.get("inputs", {})
            pipeline_name = original_execution.get("pipeline_name")
            organization_id = original_execution.get("organization_id")

            # Use input overrides if provided
            restart_inputs = input_overrides or original_inputs

            self.logger.info(
                "Starting pipeline restart",
                execution_id=execution_id,
                pipeline_name=pipeline_name,
                organization_id=organization_id,
                has_input_overrides=bool(input_overrides),
                requester=requester,
            )

            # Generate new execution ID
            new_execution_id = str(uuid4())

            # Create restart context
            restart_context = await self._create_restart_context(
                original_execution, new_execution_id
            )

            # Initialize execution record
            await self._initialize_restart_execution(
                restart_context, execution_id, new_execution_id
            )

            # Get pipeline from registry
            try:
                pipeline = await get_pipeline(pipeline_name)
                self.logger.info(
                    "Pipeline retrieved from registry",
                    pipeline_name=pipeline_name,
                    new_execution_id=new_execution_id,
                )
            except KeyError as e:
                self.logger.error(
                    "Pipeline not found in registry",
                    pipeline_name=pipeline_name,
                    error=str(e),
                )
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Pipeline '{pipeline_name}' not found in registry",
                ) from e

            # Launch restart task
            await self._launch_restart_task(
                pipeline, restart_context, restart_inputs, new_execution_id
            )

            self.logger.info(
                "Pipeline restart initiated successfully",
                original_execution_id=execution_id,
                new_execution_id=new_execution_id,
                pipeline_name=pipeline_name,
                status="accepted",
                requester=requester,
            )

            return RestartResponse(
                success=True,
                execution_id=execution_id,
                new_execution_id=new_execution_id,
                message=(
                    f"Pipeline restart initiated for execution {execution_id}. "
                    f"New execution ID: {new_execution_id}. "
                    f"Pipeline '{pipeline_name}' will run in background "
                    f"with {'overridden' if input_overrides else 'original'} inputs."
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


    async def resume_execution(
        self,
        execution_id: str,
        force: bool = False,
        requester: str = "api",
    ) -> ResumeResponse:
        """Resume execution from a snapshot.

        Args:
            execution_id: Unique identifier of the execution to resume
            force: Force resume even if compatibility checks fail
            requester: Identifier of the entity requesting the resume

        Returns:
            ResumeResponse with resume status and new execution ID

        Raises:
            HTTPException: If feature flag is disabled, snapshot not found,
                          or operation fails

        """
        # Check feature flag
        flag_detail = feature_flag_service.get_variation_detail(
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
            # Retrieve snapshot - organization_id will be validated
            # against requester context
            # For now, using a placeholder organization_id
            # TODO: Extract organization_id from auth context
            snapshot = await self.snapshot_manager.get_snapshot(
                execution_id=execution_id,
                organization_id="placeholder_org",  # TODO: Get from auth context
            )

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
                is_valid, error_msg = (
                    await self.snapshot_manager.validate_snapshot_compatibility(
                        snapshot
                    )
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

            # Deserialize Haystack native snapshot for resume
            haystack_snapshot = None
            if snapshot.haystack_native_snapshot:
                try:
                    haystack_snapshot = PipelineSnapshot.from_dict(
                        snapshot.haystack_native_snapshot
                    )
                    self.logger.info(
                        "Successfully deserialized Haystack native snapshot",
                        execution_id=execution_id,
                        break_point_component=haystack_snapshot.break_point.component_name,
                        component_visits=len(haystack_snapshot.pipeline_state.component_visits),
                    )
                except Exception as e:
                    self.logger.error(
                        "Failed to deserialize Haystack native snapshot",
                        execution_id=execution_id,
                        error=str(e),
                        exc_info=True,
                    )
                    raise HTTPException(
                        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                        detail=f"Invalid snapshot format: {str(e)}",
                    ) from e
            else:
                self.logger.warning(
                    "Snapshot missing native Haystack data",
                    execution_id=execution_id,
                )
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=(
                        "Snapshot does not contain native Haystack snapshot "
                        "data required for resume"
                    ),
                )

            # TODO: Implement actual resume execution
            # This requires:
            # 1. Reconstruct the Pipeline object for this claim/workflow
            # 2. Call pipeline.run(pipeline_snapshot=haystack_snapshot, ...)
            # 3. Create new execution record for the resumed execution
            # 4. Return new execution_id

            self.logger.info(
                "Resume snapshot validated and deserialized "
                "(execution logic not yet implemented)",
                execution_id=execution_id,
                requester=requester,
                force=force,
                break_point=haystack_snapshot.break_point.component_name,
            )

            return ResumeResponse(
                success=False,
                execution_id=execution_id,
                new_execution_id=None,
                resumed_from_component=snapshot.last_completed_component,
                message=(
                    f"Resume snapshot validated. "
                    f"Native Haystack snapshot deserialized successfully. "
                    f"Will resume from component "
                    f"'{haystack_snapshot.break_point.component_name}'. "
                    "Full pipeline execution logic not yet implemented."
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

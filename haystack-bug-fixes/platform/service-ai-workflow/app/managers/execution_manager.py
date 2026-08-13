"""Manager for execution-related business logic."""

import anyio
from fastapi import HTTPException, status
from httpx import HTTPStatusError
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_executions.core.config import EXECUTION_STEPS_INDEX, EXECUTIONS_INDEX
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import RedisManager, RedisUnavailableError
from pydantic import ValidationError
from pydantic_generated_models.execution import Execution
from pydantic_generated_models.execution_step import ExecutionStep

from app.core.config import settings
from app.execution.interrupt_controller import InterruptController
from app.models.executions import InterruptResponse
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
            data_client: DataServiceClient for data retrieval.

        """
        self.redis_client = redis_client
        self.data_client = data_client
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
                    source = {"id": hit.get("_id"), **hit.get("_source", {})}
                    results.append(Execution.model_validate(source))
                except Exception as e:
                    self.logger.warning(
                        "Failed to parse execution record, dropping", error=str(e)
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
            source = {"id": execution_id, **(response or {}).get("properties", {})}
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
                try:
                    source = {"id": hit.get("_id"), **hit.get("_source", {})}
                    results.append(ExecutionStep.model_validate(source))
                except Exception as e:
                    self.logger.warning(
                        "Failed to parse execution step record, dropping", error=str(e)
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
                try:
                    source = {"id": hit.get("_id"), **hit.get("_source", {})}
                    results.append(ExecutionStep.model_validate(source))
                except Exception as e:
                    self.logger.warning(
                        "Failed to parse execution step record, dropping",
                        error=str(e),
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
            source = {"id": step_id, **(response or {}).get("properties", {})}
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

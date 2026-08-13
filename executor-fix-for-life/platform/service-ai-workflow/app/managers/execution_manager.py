"""Manager for execution-related business logic."""

import anyio
from fastapi import HTTPException, status
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import RedisManager, RedisUnavailableError

from app.core.config import settings
from app.execution.interrupt_controller import InterruptController
from app.models.executions import InterruptResponse
from app.services.feature_flag_service import feature_flag_service

logger = setup_logging()


class ExecutionManager:
    """Handles execution management operations."""

    def __init__(self, redis_client: RedisManager):
        """Initialize ExecutionManager.

        Args:
            redis_client: Redis client instance for interrupt signaling

        """
        self.redis_client = redis_client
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

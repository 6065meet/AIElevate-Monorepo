"""Redis-based interrupt controller for distributed pipeline execution.

This module provides coordination and control-plane functionality for interruptible
Haystack pipelines in a distributed environment.
"""

from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import RedisManager
from prometheus_client import Counter, Histogram

from app.core.config import settings

logger = setup_logging()

# Prometheus metrics for coordination operations
INTERRUPT_REQUESTS = Counter(
    "workflow_interrupt_requests_total",
    "Total interrupt requests",
)

LEASE_OPERATIONS = Counter(
    "workflow_lease_operations_total",
    "Ownership lease operations",
    ["operation", "status"],
)

OWNERSHIP_CONFLICTS = Counter(
    "workflow_ownership_conflicts_total",
    "Ownership conflict detections",
)

COORDINATION_LATENCY = Histogram(
    "workflow_coordination_operation_seconds",
    "Coordination operation latency",
    ["operation"],
)


class InterruptException(Exception):
    """Raised when a pipeline execution should be interrupted."""

    pass


class InterruptController:
    """Manages pipeline execution interrupts and ownership via Redis.

    Provides coordination primitives for:
    - Requesting and checking interrupt signals
    - Acquiring and renewing execution ownership (leases)
    - Releasing ownership on completion or failure

    All operations use Redis atomic primitives for correctness in distributed
    environments.
    """

    # Key prefix patterns
    INTERRUPT_KEY_PREFIX = "interrupt:exec:"
    LEASE_KEY_PREFIX = "lease:exec:"

    def __init__(
        self,
        redis_client: RedisManager,
        lease_ttl: int | None = None,
        signal_ttl: int | None = None,
    ) -> None:
        """Initialize the interrupt controller.

        Args:
            redis_client: Connected RedisManager instance for coordination.
            lease_ttl: Default TTL for execution leases (seconds).
                Defaults to settings.INTERRUPT_LEASE_TTL.
            signal_ttl: TTL for interrupt signal keys (seconds).
                Defaults to settings.INTERRUPT_SIGNAL_TTL.

        """
        self.redis = redis_client
        self.lease_ttl = lease_ttl or settings.INTERRUPT_LEASE_TTL
        self.signal_ttl = signal_ttl or settings.INTERRUPT_SIGNAL_TTL
        logger.info(
            "InterruptController initialized",
            lease_ttl=self.lease_ttl,
            signal_ttl=self.signal_ttl,
        )

    def should_stop(self, execution_id: str) -> bool:
        """Check if an interrupt has been requested for this execution.

        Atomically consumes the interrupt signal using get_and_delete.

        Args:
            execution_id: Unique identifier for the pipeline execution.

        Returns:
            True if an interrupt was requested (and consumed), False otherwise.

        Raises:
            Exception: If the Redis operation fails.

        """
        interrupt_key = f"{self.INTERRUPT_KEY_PREFIX}{execution_id}"
        try:
            with COORDINATION_LATENCY.labels(operation="should_stop").time():
                value = self.redis.client.getdel(interrupt_key)
                if value:
                    logger.info(
                        "Interrupt signal consumed",
                        execution_id=execution_id,
                    )
                    return True
                return False
        except Exception as e:
            logger.error(
                "Failed to check interrupt signal",
                execution_id=execution_id,
                error=str(e),
            )
            raise

    def request_stop(self, execution_id: str, requester: str = "unknown") -> bool:
        """Request that a running execution be interrupted.

        Sets an interrupt flag that will be consumed by should_stop.

        Args:
            execution_id: Unique identifier for the pipeline execution.
            requester: Identifier of the entity requesting the stop.

        Returns:
            True if the interrupt signal was set, False otherwise.

        Raises:
            Exception: If the Redis operation fails.

        """
        interrupt_key = f"{self.INTERRUPT_KEY_PREFIX}{execution_id}"
        try:
            with COORDINATION_LATENCY.labels(operation="request_stop").time():
                # Set interrupt flag with reasonable TTL to avoid orphaned keys
                success = self.redis.client.set(
                    interrupt_key, requester, ex=self.signal_ttl
                )
                if success:
                    INTERRUPT_REQUESTS.inc()
                    logger.info(
                        "Interrupt signal set",
                        execution_id=execution_id,
                        requester=requester,
                        ttl=self.signal_ttl,
                    )
                return success
        except Exception as e:
            logger.error(
                "Failed to request stop",
                execution_id=execution_id,
                error=str(e),
            )
            raise

    def acquire_ownership(
        self,
        execution_id: str,
        owner_id: str,
        ttl: int | None = None,
    ) -> bool:
        """Attempt to acquire exclusive ownership of an execution.

        Uses Redis SET NX (set-if-not-exists) for atomic lease acquisition.

        Args:
            execution_id: Unique identifier for the pipeline execution.
            owner_id: Identifier of the worker/pod requesting ownership.
            ttl: Lease duration in seconds. Defaults to instance lease_ttl.

        Returns:
            True if ownership was acquired, False if already owned.

        Raises:
            Exception: If the Redis operation fails.

        """
        lease_key = f"{self.LEASE_KEY_PREFIX}{execution_id}"
        lease_duration = ttl or self.lease_ttl
        try:
            with COORDINATION_LATENCY.labels(operation="acquire_ownership").time():
                acquired = self.redis.client.setnx(
                    lease_key, owner_id, ex=lease_duration
                )
                if acquired:
                    LEASE_OPERATIONS.labels(operation="acquire", status="success").inc()
                    logger.info(
                        "Execution ownership acquired",
                        execution_id=execution_id,
                        owner_id=owner_id,
                        ttl=lease_duration,
                    )
                else:
                    LEASE_OPERATIONS.labels(
                        operation="acquire", status="conflict"
                    ).inc()
                    logger.warning(
                        "Execution ownership already held",
                        execution_id=execution_id,
                        owner_id=owner_id,
                    )
                return acquired
        except Exception as e:
            LEASE_OPERATIONS.labels(operation="acquire", status="error").inc()
            logger.error(
                "Failed to acquire ownership",
                execution_id=execution_id,
                owner_id=owner_id,
                error=str(e),
            )
            raise

    def renew_ownership(
        self,
        execution_id: str,
        owner_id: str | None = None,
        ttl: int | None = None,
    ) -> bool:
        """Renew the lease on an execution (heartbeat).

        Sets a new TTL on the existing lease key. Optionally validates that the
        current owner matches the expected owner_id to detect conflicts.

        Args:
            execution_id: Unique identifier for the pipeline execution.
            owner_id: Expected owner identifier for conflict detection (optional).
            ttl: New lease duration in seconds. Defaults to instance lease_ttl.

        Returns:
            True if the TTL was successfully set, False if key does not exist or
            ownership conflict detected.

        Raises:
            Exception: If the Redis operation fails.

        """
        lease_key = f"{self.LEASE_KEY_PREFIX}{execution_id}"
        lease_duration = ttl or self.lease_ttl
        try:
            with COORDINATION_LATENCY.labels(operation="renew_ownership").time():
                # Check for ownership conflict if owner_id provided
                if owner_id:
                    current_owner = self.redis.get(lease_key)
                    if current_owner and current_owner != owner_id:
                        OWNERSHIP_CONFLICTS.inc()
                        logger.error(
                            "Ownership conflict - lease held by different owner",
                            execution_id=execution_id,
                            expected_owner=owner_id,
                            actual_owner=current_owner,
                        )
                        return False

                renewed = self.redis.client.expire(lease_key, lease_duration)
                if renewed:
                    LEASE_OPERATIONS.labels(operation="renew", status="success").inc()
                    logger.debug(
                        "Execution ownership renewed",
                        execution_id=execution_id,
                        ttl=lease_duration,
                    )
                else:
                    LEASE_OPERATIONS.labels(operation="renew", status="notfound").inc()
                    logger.warning(
                        "Ownership renewal failed - key does not exist",
                        execution_id=execution_id,
                    )
                return renewed
        except Exception as e:
            LEASE_OPERATIONS.labels(operation="renew", status="error").inc()
            logger.error(
                "Failed to renew ownership",
                execution_id=execution_id,
                error=str(e),
            )
            raise

    def release_ownership(self, execution_id: str) -> bool:
        """Release ownership of an execution.

        Deletes the lease key, allowing other workers to acquire ownership.

        Args:
            execution_id: Unique identifier for the pipeline execution.

        Returns:
            True if the lease was deleted, False if it did not exist.

        Raises:
            Exception: If the Redis operation fails.

        """
        lease_key = f"{self.LEASE_KEY_PREFIX}{execution_id}"
        try:
            with COORDINATION_LATENCY.labels(operation="release_ownership").time():
                count = self.redis.client.delete(lease_key)
                deleted = count > 0
                if deleted:
                    LEASE_OPERATIONS.labels(operation="release", status="success").inc()
                    logger.info(
                        "Execution ownership released",
                        execution_id=execution_id,
                    )
                else:
                    LEASE_OPERATIONS.labels(
                        operation="release", status="notfound"
                    ).inc()
                    logger.debug(
                        "Ownership release no-op - key did not exist",
                        execution_id=execution_id,
                    )
                return deleted
        except Exception as e:
            LEASE_OPERATIONS.labels(operation="release", status="error").inc()
            logger.error(
                "Failed to release ownership",
                execution_id=execution_id,
                error=str(e),
            )
            raise

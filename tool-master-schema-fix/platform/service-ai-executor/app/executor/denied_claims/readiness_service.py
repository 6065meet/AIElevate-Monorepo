"""Denied-claims connection readiness policy."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta, timezone

from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)
from library_ai_executions.execution_recorder import (
    ExecutionStatus,
    ExecutionStepStatus,
)
from library_ai_logging.logging_config import setup_logging

from app.models.denied_claims import ConnectionRunResult
from app.utils.retry import build_retry

logger = setup_logging(__name__)

RecordTerminalExecution = Callable[..., Awaitable[None]]


class DeniedClaimsReadinessService:
    """Evaluate whether one denied-claims connection is ready to dispatch."""

    def __init__(
        self,
        *,
        connections_service: ConnectionsServiceClient,
        record_terminal_execution: RecordTerminalExecution,
    ) -> None:
        """Initialize readiness dependencies."""
        self._connections_service = connections_service
        self._record_terminal_execution = record_terminal_execution

    async def evaluate_connection_readiness(
        self,
        connection: dict,
    ) -> ConnectionRunResult:
        """Return whether one connection is ready for denied-claims dispatch."""
        connection_id = connection["connection_id"]
        org_id = connection["org_id"]
        frequency = connection.get("frequency")
        last_processed_at = connection.get("last_processed_at")

        logger.info(
            "[org_id:%s] Evaluating denied-claims readiness for connection %s "
            "(frequency=%s, last_processed_at=%s)",
            org_id,
            connection_id,
            frequency,
            last_processed_at,
        )

        if await self.should_skip_due_to_frequency(
            last_processed_at,
            frequency,
            org_id,
        ):
            await self._record_terminal_execution(
                org_id=org_id,
                step_name="frequency_check",
                step_uuid="frequency_check",
                status=ExecutionStatus.SKIPPED,
                step_status=ExecutionStepStatus.SKIPPED,
                component_name="ExecutionService",
                component_description=(
                    "Executor skipped denied_claims_remediation due to frequency policy"
                ),
                error_type="FrequencySkip",
                error_message=(
                    f"Connection {connection_id} skipped due to frequency "
                    f"policy ({frequency})"
                ),
            )
            logger.info(
                "[org_id:%s] Skipping connection %s due to frequency check "
                "(frequency=%s, last_processed_at=%s)",
                org_id,
                connection_id,
                frequency,
                last_processed_at,
            )
            return ConnectionRunResult(
                outcome="skipped",
                reason="frequency_check",
            )

        if not await self.test_connection(org_id, connection_id):
            await self._record_terminal_execution(
                org_id=org_id,
                step_name="connection_test",
                step_uuid="connection_test",
                status=ExecutionStatus.SKIPPED,
                step_status=ExecutionStepStatus.SKIPPED,
                component_name="ExecutionService",
                component_description=(
                    "Executor skipped denied_claims_remediation because "
                    "connection validation failed"
                ),
                error_type="ConnectionTestFailed",
                error_message=(
                    f"Connection test failed for connection {connection_id}"
                ),
            )
            logger.warning(
                "[org_id:%s] Connection test failed for %s",
                org_id,
                connection_id,
            )
            return ConnectionRunResult(
                outcome="skipped",
                reason="connection_test_failed",
            )

        logger.info(
            "[org_id:%s] Connection %s is ready for denied-claims dispatch",
            org_id,
            connection_id,
        )
        return ConnectionRunResult(outcome="ready")

    async def should_skip_due_to_frequency(
        self,
        last_processed_str: str,
        frequency: str,
        org_id: str | None = None,
    ) -> bool:
        """Check whether connection should be skipped based on frequency rules."""
        if not last_processed_str or not frequency:
            logger.info(
                "[org_id:%s] Frequency check allows run: missing last_processed_at "
                "or frequency (frequency=%s, last_processed_at=%s)",
                org_id,
                frequency,
                last_processed_str,
            )
            return False

        last_processed = parse_datetime(last_processed_str)
        now = datetime.now(timezone.utc)
        should_skip, next_eligible_at, policy = frequency_skip_context(
            last_processed=last_processed,
            frequency=frequency,
            now=now,
        )

        if policy is None:
            logger.info(
                "[org_id:%s] Frequency check allows run: unrecognized frequency=%s "
                "last_processed_at=%s",
                org_id,
                frequency,
                last_processed_str,
            )
            return False

        if should_skip:
            logger.info(
                "[org_id:%s] Skipping due to frequency policy: frequency=%s "
                "policy=%s last_processed_at=%s elapsed_seconds=%s "
                "next_eligible_at=%s",
                org_id,
                frequency,
                policy,
                last_processed.isoformat().replace("+00:00", "Z"),
                int((now - last_processed).total_seconds()),
                (
                    next_eligible_at.isoformat().replace("+00:00", "Z")
                    if next_eligible_at is not None
                    else None
                ),
            )
            return True

        logger.info(
            "[org_id:%s] Frequency check allows run: frequency=%s policy=%s "
            "last_processed_at=%s elapsed_seconds=%s",
            org_id,
            frequency,
            policy,
            last_processed.isoformat().replace("+00:00", "Z"),
            int((now - last_processed).total_seconds()),
        )
        return False

    @build_retry(max_attempts=3)
    async def test_connection(self, org_id: str, connection_id: str) -> bool:
        """Test database connection."""
        try:
            response = await self._connections_service.test_connection(
                org_id,
                connection_id,
            )

            if response.get("success") is True:
                message = response.get("message")
                logger.info(
                    "[org_id:%s] Connection test successful for %s: %s",
                    org_id,
                    connection_id,
                    message,
                )
                return True

            logger.warning(
                "[org_id:%s] Connection test failed for %s: %s",
                org_id,
                connection_id,
                response,
            )
            return False
        except Exception as e:  # noqa: BLE001
            logger.error(
                "[org_id:%s] Connection test failed for %s: %s",
                org_id,
                connection_id,
                e,
            )
            return False


def parse_datetime(datetime_str: str) -> datetime:
    """Parse datetime string from Elasticsearch responses."""
    if not datetime_str:
        return datetime.now(timezone.utc)

    if "T" in datetime_str:
        if "+" in datetime_str:
            datetime_str = datetime_str.split("+")[0]
        if datetime_str.endswith("Z"):
            datetime_str = datetime_str[:-1]
        if "." in datetime_str:
            date_part, ms = datetime_str.split(".")
            ms = ms[:6].ljust(6, "0")
            datetime_str = f"{date_part}.{ms}"
            fmt = "%Y-%m-%dT%H:%M:%S.%f"
        else:
            fmt = "%Y-%m-%dT%H:%M:%S"
    else:
        fmt = "%Y-%m-%d %H:%M:%S"

    parsed = datetime.strptime(datetime_str, fmt)
    return parsed.replace(tzinfo=timezone.utc)


def frequency_skip_context(
    *,
    last_processed: datetime,
    frequency: str,
    now: datetime,
) -> tuple[bool, datetime | None, str | None]:
    """Return frequency skip decision, next eligible time, and policy label."""
    time_since_last = now - last_processed

    if frequency == "hourly":
        should_skip = (
            last_processed.date() == now.date() and last_processed.hour == now.hour
        )
        next_eligible_at = last_processed.replace(
            minute=0,
            second=0,
            microsecond=0,
        ) + timedelta(hours=1)
        return (
            should_skip,
            next_eligible_at,
            "same_hour",
        )
    if frequency == "daily":
        should_skip = last_processed.date() == now.date()
        return (
            should_skip,
            (
                last_processed.replace(hour=0, minute=0, second=0, microsecond=0)
                + timedelta(days=1)
            ),
            "same_day",
        )
    if frequency == "every 12 hours":
        return (
            time_since_last < timedelta(hours=12),
            last_processed + timedelta(hours=12),
            "within_12_hours",
        )

    return False, None, None

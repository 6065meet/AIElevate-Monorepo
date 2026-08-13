"""Denied-claims workflow-service dispatch handoff."""

from __future__ import annotations

import json
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from library_ai_executions.execution_recorder import (
    ExecutionStatus,
    ExecutionStepStatus,
)
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client import ExecutionRuntimeCoordinator

from app.core.config import settings
from app.utils.retry import build_retry

logger = setup_logging(__name__)

RecordTerminalExecution = Callable[..., Awaitable[None]]


@dataclass(frozen=True, slots=True)
class DeniedClaimsDispatchResult:
    """Result of dispatching one denied-claims workflow handoff."""

    accepted: bool
    reason: str | None = None
    execution_id: str | None = None


class DeniedClaimsWorkflowGateway:
    """Own the runtime handoff and API call into service-ai-workflow."""

    def __init__(
        self,
        *,
        api_client: Any,
        runtime_coordinator: ExecutionRuntimeCoordinator | None,
        record_terminal_execution: RecordTerminalExecution,
    ) -> None:
        """Initialize workflow dispatch dependencies."""
        self._api_client = api_client
        self._runtime_coordinator = runtime_coordinator
        self._record_terminal_execution = record_terminal_execution

    @build_retry(max_attempts=3)
    async def dispatch_remediation(
        self,
        *,
        connection_id: str,
        org_id: str,
        is_notes: bool,
    ) -> DeniedClaimsDispatchResult:
        """Dispatch one pre-validated denied-claims connection to workflow."""
        try:
            request_body = {
                "connection_id": connection_id,
                "org_id": org_id,
                "is_notes": str(is_notes).lower(),
            }

            if self._runtime_coordinator is None:
                raise RuntimeError("Denied-claims runtime coordinator unavailable")

            dispatch = await self._runtime_coordinator.mark_dispatched(
                org_id,
                owner_service="executor",
                owner_instance_id=settings.SERVICE_NAME,
                connection_id=connection_id,
                trigger_source="executor",
                dispatched_at=datetime.now(timezone.utc)
                .isoformat()
                .replace("+00:00", "Z"),
            )
            if not dispatch.accepted or dispatch.record is None:
                logger.warning(
                    ("[org_id:%s] Denied-claims dispatch blocked by runtime state: %s"),
                    org_id,
                    dispatch.reason,
                )
                return DeniedClaimsDispatchResult(
                    accepted=False,
                    reason=dispatch.reason or "runtime_state_blocked",
                )

            request_body["executor_handoff_token"] = dispatch.record.owner_token

            logger.info(
                "[org_id:%s] Triggering denied-claims remediation workflow for "
                "connection %s with body: %s",
                org_id,
                connection_id,
                request_body,
            )
            response = await self._api_client.post(
                "/api/v1/workflows/compute/denied_claims_remediation",
                data=request_body,
            )
            execution_id = extract_execution_id_from_response(response)

            logger.info(
                "[org_id:%s] Successfully triggered denied-claims remediation "
                "workflow for connection %s, execution_id=%s, response status: %s",
                org_id,
                connection_id,
                execution_id,
                response.status_code,
            )
            return DeniedClaimsDispatchResult(
                accepted=True,
                execution_id=execution_id,
            )

        except Exception as exc:  # noqa: BLE001
            await self._record_terminal_execution(
                org_id=org_id,
                step_name="dispatch_to_workflow_service",
                step_uuid="dispatch_to_workflow_service",
                status=ExecutionStatus.FAILED,
                step_status=ExecutionStepStatus.FAILED,
                component_name="ExecutionService",
                component_description=(
                    "Executor failed to dispatch denied_claims_remediation to "
                    "service-ai-workflow"
                ),
                error_type=type(exc).__name__,
                error_message=str(exc),
            )
            logger.error(
                "[org_id:%s] Error triggering denied-claims remediation workflow "
                "for connection %s: %s",
                org_id,
                connection_id,
                exc,
            )
            return DeniedClaimsDispatchResult(
                accepted=False,
                reason=type(exc).__name__,
            )


def extract_execution_id_from_response(response: Any) -> str | None:
    """Extract workflow execution ID from the accepted response payload."""
    try:
        payload = response.json()
    except Exception:  # noqa: BLE001
        return None

    if not isinstance(payload, dict):
        return None

    execution_id = payload.get("execution_id")
    if isinstance(execution_id, str) and execution_id:
        return execution_id

    answer = payload.get("answer")
    if not isinstance(answer, str):
        return None

    try:
        answer_payload = json.loads(answer)
    except (TypeError, ValueError):
        return None

    execution_id = answer_payload.get("execution_id")
    if isinstance(execution_id, str) and execution_id:
        return execution_id
    return None

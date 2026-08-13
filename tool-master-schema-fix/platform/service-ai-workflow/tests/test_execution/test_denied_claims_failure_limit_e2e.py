"""End-to-end regression test for denied-claims failure-limit interruption."""

from __future__ import annotations

import asyncio
import json
from datetime import datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from haystack import tracing
from library_ai_executions import ExecutionStatus

from app.models.denied_claims import DeniedClaimsRemediationRequest, StoredClaim
from app.observability import HaystackExecutionTracer
from app.pipelines.denied_claims_remediation.phase2 import (
    FailureLimitExceededInterrupt,
)
from app.pipelines.denied_claims_remediation.pipeline import (
    DeniedClaimsRemediationPipeline,
)
from app.runtime import background_tasks


def _complete_phase1_result() -> dict[str, object]:
    """Return a phase-1 result that satisfies the enqueue-completeness guard."""
    phase1_claim = {"claim_id": "phase1-claim"}
    return {
        "claims_presence_gate": {"has_claims": True},
        "existing_claims_filter": {"filtered_claims": [phase1_claim]},
        "claim_processing": {"stored_claims": [phase1_claim]},
    }


class FakeAsyncRedis:
    """Minimal async Redis client for running-state and step-buffer assertions."""

    def __init__(self) -> None:
        """Initialize in-memory string and list storage."""
        self.values: dict[str, str] = {}
        self.lists: dict[str, list[str]] = {}
        self.set_values: list[tuple[str, str]] = []
        self.deleted_keys: list[str] = []

    async def set(self, key: str, value: str, **_kwargs):
        """Store one string value."""
        self.set_values.append((key, value))
        self.values[key] = value
        return True

    async def delete(self, *keys: str):
        """Delete string or list values and return the number removed."""
        deleted = 0
        for key in keys:
            self.deleted_keys.append(key)
            deleted += int(key in self.values or key in self.lists)
            self.values.pop(key, None)
            self.lists.pop(key, None)
        return deleted

    async def rpush(self, key: str, value: str):
        """Append one value to a list."""
        self.lists.setdefault(key, []).append(value)
        return len(self.lists[key])

    async def expire(self, _key: str, _ttl: int):
        """Accept TTL updates without expiring test values."""
        return True

    async def lrange(self, key: str, _start: int, _end: int):
        """Return a copy of one stored list."""
        return self.lists.get(key, []).copy()


def _claim(index: int) -> StoredClaim:
    """Build one stored claim for the phase-two backlog."""
    claim = StoredClaim(
        claim_id=f"claim-{index}",
        trans_id=f"trans-{index}",
        claim_create_timestamp=datetime.now(),
        denial_timestamp=datetime.now(),
        org_id="org-e2e",
    )
    claim.es_doc_id = f"doc-{index}"
    return claim


def _execution_recorder(execution_id: str) -> AsyncMock:
    """Build a recorder mock that supports the tracer's real recording path."""
    recorder = AsyncMock()
    recorder.start_execution = AsyncMock(return_value=execution_id)
    recorder.record_step = AsyncMock()
    recorder.record_steps = AsyncMock()
    recorder.update_execution = AsyncMock()
    recorder.end_execution = AsyncMock()
    recorder._build_step_payload = MagicMock(
        side_effect=lambda **kwargs: {
            "execution_id": execution_id,
            "step_uuid": kwargs["step_uuid"],
            "step_name": kwargs["step_name"],
            "status": kwargs["status"].value,
            "component_name": kwargs.get("component_name"),
        }
    )
    return recorder


@pytest.mark.asyncio
async def test_denied_claims_failure_limit_interrupts_end_to_end(monkeypatch):
    """Exercise endpoint handoff, phase-two early stop, and execution finalization."""
    execution_id = "exec-failure-limit-e2e"
    failure_limit = 25
    claims = [_claim(index) for index in range(1, 31)]
    started_claims: list[str] = []
    claim_status_updates: list[tuple[str, str, str | None]] = []
    active_batch_started = asyncio.Event()

    monkeypatch.setattr(
        "app.pipelines.denied_claims_remediation.phase2.settings.PIPELINE_MAX_FAILURES",
        failure_limit,
    )

    class FakeRetriever:
        """Return one backlog page containing more claims than the active batch."""

        async def run_async(self, **_kwargs):
            return {
                "claims": claims,
                "has_more": False,
                "total_count": len(claims),
            }

    class FakeStatusUpdater:
        """Capture claim-processing document updates without a data service."""

        async def run_async(self, *, claim, status, error=None, **_kwargs):
            claim_status_updates.append((claim.claim_id, status, error))
            return {"success": True}

    class FakeProcessor:
        """Reach the failure limit while allowing its active batch peer to finish."""

        async def run_async(self, *, claim, **_kwargs):
            started_claims.append(claim.claim_id)
            if claim.claim_id == "claim-26":
                active_batch_started.set()
                claim_status_updates.append((claim.claim_id, "completed", None))
                return {"claim_id": claim.claim_id, "status": "completed"}
            if claim.claim_id == "claim-25":
                await active_batch_started.wait()
            if int(claim.claim_id.removeprefix("claim-")) <= failure_limit:
                raise RuntimeError("shared dependency unavailable")
            raise AssertionError(f"Unexpected claim started: {claim.claim_id}")

    pipeline = DeniedClaimsRemediationPipeline()
    pipeline._verify_connection_exists = AsyncMock(return_value=None)
    pipeline._verify_icd10_corpus_exists = AsyncMock(return_value=None)
    real_pipeline_run = pipeline.run

    async def run_with_two_claims_in_flight(**kwargs):
        return await real_pipeline_run(max_concurrent=2, **kwargs)

    pipeline.run = run_with_two_claims_in_flight

    recorder = _execution_recorder(execution_id)
    runtime_record = SimpleNamespace(
        owner_token="workflow-owner-token",
        execution_id=execution_id,
    )
    runtime_coordinator = MagicMock()
    runtime_coordinator.claim_running = AsyncMock(
        return_value=SimpleNamespace(accepted=True, record=runtime_record)
    )
    runtime_coordinator.release = AsyncMock(return_value=True)
    interrupt_controller = MagicMock()
    interrupt_controller.request_stop = MagicMock(return_value=True)
    interrupt_controller.clear_signal = MagicMock(return_value=False)
    redis_client = FakeAsyncRedis()
    redis_manager = SimpleNamespace(client=redis_client)

    package_api = SimpleNamespace(
        ClaimProcessingElasticRetrieverNode=FakeRetriever,
        unified_claim_processor=SimpleNamespace(UnifiedClaimProcessor=FakeProcessor),
        ClaimProcessingStatusElasticUpdateNode=FakeStatusUpdater,
        HaystackExecutionTracer=HaystackExecutionTracer,
        ExecutionRecorder=lambda _context: recorder,
    )
    tracer = HaystackExecutionTracer(
        interrupt_controller=interrupt_controller,
        redis_client=redis_manager,
    )
    tracing.enable_tracing(tracer)
    update_last_processed = AsyncMock()

    body = DeniedClaimsRemediationRequest(
        connection_id="conn-e2e",
        org_id="org-e2e",
        execution_id=execution_id,
        executor_handoff_token="executor-handoff-token",
        is_notes="false",
    )

    try:
        with (
            patch(
                "app.api.v1.endpoints.pipelines.get_pipeline",
                new=AsyncMock(return_value=pipeline),
            ),
            patch(
                "app.api.v1.endpoints.pipelines.get_denied_claims_runtime_coordinator",
                return_value=runtime_coordinator,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.pipeline.run_phase1",
                new=AsyncMock(return_value=_complete_phase1_result()),
            ),
            patch(
                "app.pipelines.denied_claims_remediation.pipeline._package_api",
                return_value=package_api,
            ),
            patch(
                "app.pipelines.denied_claims_remediation.pipeline._update_connection_last_processed",
                update_last_processed,
            ),
            patch(
                "app.observability.haystack_tracer.ExecutionRecorder",
                return_value=recorder,
            ),
            patch(
                "app.observability.haystack_tracer.feature_flag_service.get_variation_detail",
                new_callable=AsyncMock,
                return_value={"value": False},
            ),
        ):
            from app.api.v1.endpoints.pipelines import run_denied_claims_remediation

            response = await run_denied_claims_remediation(body)
            answer = json.loads(response.answer)
            assert answer["status"] == "accepted"
            assert answer["execution_id"] == execution_id

            task = background_tasks._TASKS_BY_EXECUTION_ID[execution_id]
            with pytest.raises(
                FailureLimitExceededInterrupt,
                match="failed_claims=25, limit=25",
            ):
                await asyncio.wait_for(task, timeout=5)

        assert started_claims == [f"claim-{index}" for index in range(1, 27)]
        assert all(
            claim_id not in started_claims
            for claim_id in ("claim-27", "claim-28", "claim-29", "claim-30")
        )

        for index in range(1, 26):
            claim_id = f"claim-{index}"
            assert [
                update for update in claim_status_updates if update[0] == claim_id
            ] == [
                (claim_id, "in_progress", None),
                (claim_id, "failed", "shared dependency unavailable"),
            ]
        assert [
            update for update in claim_status_updates if update[0] == "claim-26"
        ] == [
            ("claim-26", "in_progress", None),
            ("claim-26", "completed", None),
        ]
        assert len(claim_status_updates) == 52
        assert all(status != "not_started" for _, status, _ in claim_status_updates)
        assert all(
            claim_id not in {"claim-27", "claim-28", "claim-29", "claim-30"}
            for claim_id, _, _ in claim_status_updates
        )

        await asyncio.wait_for(
            tracer.flush_execution_updates(recorder, execution_id),
            timeout=5,
        )

        statuses = [
            call.kwargs.get("status")
            for call in recorder.update_execution.await_args_list
            if call.kwargs.get("status") is not None
        ]
        assert statuses
        assert ExecutionStatus.RUNNING in statuses
        assert ExecutionStatus.INTERRUPT_REQUESTED in statuses
        assert statuses[-1] == ExecutionStatus.INTERRUPTED
        assert statuses.index(ExecutionStatus.INTERRUPT_REQUESTED) < statuses.index(
            ExecutionStatus.INTERRUPTED
        )
        interrupt_requested_update = next(
            call.kwargs
            for call in recorder.update_execution.await_args_list
            if call.kwargs.get("status") == ExecutionStatus.INTERRUPT_REQUESTED
        )
        assert interrupt_requested_update["nodes_passed"] > 0
        assert interrupt_requested_update["errors"]["count"] >= failure_limit
        recorder.end_execution.assert_awaited_once_with(
            ExecutionStatus.INTERRUPTED,
            errors=interrupt_requested_update["errors"],
        )
        final_summary_update = recorder.update_execution.await_args_list[-1].kwargs
        assert final_summary_update["status"] == ExecutionStatus.INTERRUPTED
        assert (
            final_summary_update["nodes_passed"]
            == interrupt_requested_update["nodes_passed"]
        )
        assert final_summary_update["errors"] == interrupt_requested_update["errors"]
        assert tracer._terminal_status_sent[execution_id] == (
            ExecutionStatus.INTERRUPTED.value
        )

        recorded_steps = [
            step
            for call in recorder.record_steps.await_args_list
            for step in call.args[0]
        ]
        recorded_step_names = [step["step_name"] for step in recorded_steps]
        assert "phase2_failure_limit_exceeded" in recorded_step_names
        assert "phase2_complete" not in recorded_step_names
        failure_limit_step = next(
            step
            for step in recorded_steps
            if step["step_name"] == "phase2_failure_limit_exceeded"
        )
        assert failure_limit_step["status"] == "failed"
        assert interrupt_requested_update["nodes_passed"] == len(recorded_steps)
        update_last_processed.assert_not_awaited()
        interrupt_controller.request_stop.assert_not_called()
        running_key = tracer._running_key("org-e2e")
        assert (running_key, execution_id) in redis_client.set_values
        assert running_key in redis_client.deleted_keys
        assert running_key not in redis_client.values
        assert tracer._step_buffer_key(execution_id) not in redis_client.lists

        runtime_coordinator.claim_running.assert_awaited_once()
        runtime_coordinator.release.assert_awaited_once_with(
            "org-e2e",
            owner_token="workflow-owner-token",
        )

        recorder.update_execution.reset_mock()
        await tracer._queue_execution_update(
            recorder,
            execution_id,
            status=ExecutionStatus.RUNNING,
            force=True,
        )
        recorder.update_execution.assert_not_awaited()
    finally:
        tracing.disable_tracing()
        task = background_tasks._TASKS_BY_EXECUTION_ID.pop(execution_id, None)
        if task is not None:
            background_tasks._TASKS.pop(task, None)

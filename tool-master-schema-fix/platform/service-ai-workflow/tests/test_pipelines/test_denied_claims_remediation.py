"""Tests for denied claims remediation pipeline components."""

from __future__ import annotations

from datetime import datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from library_ai_executions import ExecutionStatus

from app.models.denied_claims import DeniedClaim, StoredClaim
from app.pipelines import denied_claims_remediation as dcr
from app.pipelines.denied_claims_remediation import pipeline as dcr_pipeline
from app.pipelines.denied_claims_remediation.phase2 import Phase2ProcessingResult


@pytest.fixture
def denied_claims() -> list[DeniedClaim]:
    """Provide sample denied claims."""
    return [
        DeniedClaim(
            claim_id="claim_1",
            trans_id="trans_1",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org_123",
        ),
        DeniedClaim(
            claim_id="claim_2",
            trans_id="trans_2",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org_123",
        ),
    ]


@pytest.fixture
def stored_claims() -> list[StoredClaim]:
    """Provide sample stored claims."""
    return [
        StoredClaim(
            claim_id="stored_1",
            trans_id="trans_1",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org_123",
        ),
        StoredClaim(
            claim_id="stored_2",
            trans_id="trans_2",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org_123",
        ),
        StoredClaim(
            claim_id="stored_3",
            trans_id="trans_3",
            claim_create_timestamp=datetime.now(),
            denial_timestamp=datetime.now(),
            org_id="org_123",
        ),
    ]


def _complete_phase1_result(*, has_claims: bool) -> dict[str, object]:
    """Return the minimum phase-1 output bundle accepted by the enqueue guard."""
    return {
        "claims_presence_gate": {"has_claims": has_claims},
        "existing_claims_filter": {"filtered_claims": []},
        "claim_processing": {"stored_claims": []},
    }


@pytest.mark.asyncio
async def test_maybe_await_handles_sync_and_async():
    """_maybe_await should handle both awaitables and values."""

    async def async_value() -> int:
        return 7

    assert await dcr._maybe_await(async_value()) == 7
    assert await dcr._maybe_await(5) == 5


@pytest.mark.parametrize(
    ("phase2_result", "expected"),
    [
        (
            Phase2ProcessingResult(
                processed_claims=0,
                successful_claims=0,
                failed_claims=0,
            ),
            True,
        ),
        (
            Phase2ProcessingResult(
                processed_claims=3,
                successful_claims=3,
                failed_claims=0,
            ),
            True,
        ),
        (
            Phase2ProcessingResult(
                processed_claims=3,
                successful_claims=2,
                failed_claims=1,
            ),
            True,
        ),
        (
            Phase2ProcessingResult(
                processed_claims=3,
                successful_claims=0,
                failed_claims=3,
            ),
            False,
        ),
    ],
)
def test_should_update_last_processed_matches_terminal_outcome(
    phase2_result,
    expected,
):
    """Only completed no-work, successful, and partial-success runs update."""
    assert dcr_pipeline._should_update_last_processed(phase2_result) is expected


@pytest.mark.parametrize(
    ("phase1_result", "expected"),
    [
        ({}, False),
        (
            {
                "existing_claims_filter": {"filtered_claims": [object(), object()]},
                "claim_processing": {"stored_claims": [object(), object()]},
            },
            True,
        ),
        (
            {
                "existing_claims_filter": {"filtered_claims": [object(), object()]},
                "claim_processing": {"stored_claims": [object()]},
            },
            False,
        ),
        (
            {
                "existing_claims_filter": {"filtered_claims": object()},
                "claim_processing": {"stored_claims": []},
            },
            False,
        ),
    ],
)
def test_phase1_enqueue_complete_detects_partial_queueing(phase1_result, expected):
    """Watermark guard should fail when not every filtered claim was stored."""
    assert dcr_pipeline._phase1_enqueue_complete(phase1_result) is expected


@pytest.mark.asyncio
async def test_update_connection_last_processed_updates_via_connections_client():
    """Connection watermark helper should update and close the connections client."""
    connections_client = MagicMock()
    connections_client.update_last_processed_at = AsyncMock()
    connections_client.close = AsyncMock()

    with patch.object(
        dcr_pipeline,
        "ConnectionsServiceClient",
        return_value=connections_client,
    ):
        await dcr_pipeline._update_connection_last_processed("conn-1")

    connections_client.update_last_processed_at.assert_awaited_once()
    args = connections_client.update_last_processed_at.await_args.args
    assert args[0] == "conn-1"
    assert args[1].endswith("Z")
    connections_client.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_update_connection_last_processed_closes_client_when_update_fails():
    """The data client should close even if the watermark update fails."""
    connections_client = MagicMock()
    connections_client.update_last_processed_at = AsyncMock(
        side_effect=RuntimeError("write failed")
    )
    connections_client.close = AsyncMock()

    with (
        patch.object(
            dcr_pipeline,
            "ConnectionsServiceClient",
            return_value=connections_client,
        ),
        pytest.raises(RuntimeError, match="write failed"),
    ):
        await dcr_pipeline._update_connection_last_processed("conn-1")

    connections_client.close.assert_awaited_once()


@pytest.mark.asyncio
async def test_claims_presence_gate_reports_counts(denied_claims):
    """ClaimsPresenceGate should return count and has_claims flags."""
    gate = dcr.ClaimsPresenceGate()
    result = await gate.run_async(denied_claims)

    assert result["claim_count"] == 2
    assert result["has_claims"] is True


@pytest.mark.asyncio
async def test_denied_claims_retriever_adapter_prefers_async():
    """Adapter should call run_async when available."""
    retriever = MagicMock()
    retriever.run_async = AsyncMock(return_value={"claims": ["a"]})

    adapter = dcr.DeniedClaimsRetrieverAdapter(retriever=retriever)
    result = await adapter.run_async(connection_id="c1", org_id="o1")

    retriever.run_async.assert_called_once()
    assert result["claims"] == ["a"]


@pytest.mark.asyncio
async def test_denied_claims_retriever_adapter_uses_sync():
    """Adapter should fall back to sync run when async is missing."""

    class SyncRetriever:
        def run(self, **_kwargs):
            return {"claims": ["b"]}

    retriever = SyncRetriever()

    adapter = dcr.DeniedClaimsRetrieverAdapter(retriever=retriever)
    result = await adapter.run_async(connection_id="c1", org_id="o1")

    assert result["claims"] == ["b"]


@pytest.mark.asyncio
async def test_existing_claims_filter_with_fallback_filters(denied_claims):
    """Filter should return filtered_claims on success."""
    filter_node = MagicMock()
    filter_node.run_async = AsyncMock(
        return_value={"filtered_claims": denied_claims[:1]}
    )

    component = dcr.ExistingClaimsFilterWithFallback(filter_node=filter_node)
    result = await component.run_async(denied_claims, org_id="org_123")

    assert result["filtered_claims"] == denied_claims[:1]
    filter_node.run_async.assert_called_once()


@pytest.mark.asyncio
async def test_existing_claims_filter_with_fallback_returns_all_on_error(
    denied_claims,
):
    """Filter should return all claims on error."""
    filter_node = MagicMock()
    filter_node.run_async = AsyncMock(side_effect=RuntimeError("boom"))

    component = dcr.ExistingClaimsFilterWithFallback(filter_node=filter_node)
    result = await component.run_async(denied_claims, org_id="org_123")

    assert result["filtered_claims"] == denied_claims


@pytest.mark.asyncio
async def test_existing_claims_filter_with_fallback_uses_sync(denied_claims):
    """Filter should support sync run implementations."""

    class SyncFilter:
        def run(self, **_kwargs):
            return {"filtered_claims": denied_claims[:1]}

    component = dcr.ExistingClaimsFilterWithFallback(filter_node=SyncFilter())
    result = await component.run_async(denied_claims, org_id="org_123")

    assert result["filtered_claims"] == denied_claims[:1]


@pytest.mark.asyncio
async def test_elasticsearch_indexing_wait_sleeps_on_stored_claims(stored_claims):
    """Indexing wait should sleep when claims exist."""
    wait_component = dcr.ElasticsearchIndexingWait()

    with patch(
        "app.pipelines.denied_claims_remediation.asyncio.sleep",
        new=AsyncMock(),
    ) as sleep_mock:
        result = await wait_component.run_async(stored_claims[:1])

    sleep_mock.assert_awaited_once_with(3)
    assert result["stored_claims"] == stored_claims[:1]


@pytest.mark.asyncio
async def test_elasticsearch_indexing_wait_skips_sleep_on_empty():
    """Indexing wait should skip sleeping with no claims."""
    wait_component = dcr.ElasticsearchIndexingWait()

    with patch(
        "app.pipelines.denied_claims_remediation.asyncio.sleep",
        new=AsyncMock(),
    ) as sleep_mock:
        result = await wait_component.run_async([])

    sleep_mock.assert_not_called()
    assert result["stored_claims"] == []


@pytest.mark.asyncio
async def test_claim_processing_pusher_adapter_prefers_async(denied_claims):
    """Adapter should use async storer when available."""
    storer = MagicMock()
    storer.run_async = AsyncMock(return_value={"stored_claims": ["x"]})

    adapter = dcr.ClaimProcessingElasticPusherAdapter(storer=storer)
    result = await adapter.run_async(denied_claims)

    storer.run_async.assert_called_once()
    assert result["stored_claims"] == ["x"]


@pytest.mark.asyncio
async def test_claim_processing_pusher_adapter_uses_sync(denied_claims):
    """Adapter should use sync storer when async is missing."""

    class SyncStorer:
        def run(self, **_kwargs):
            return {"stored_claims": ["y"]}

    storer = SyncStorer()

    adapter = dcr.ClaimProcessingElasticPusherAdapter(storer=storer)
    result = await adapter.run_async(denied_claims)

    assert result["stored_claims"] == ["y"]


@pytest.mark.asyncio
async def test_unprocessed_claims_collector_skips_when_no_claims():
    """Collector should short-circuit when should_process is False."""
    retriever = MagicMock()
    retriever.run_async = AsyncMock()

    collector = dcr.UnprocessedClaimsCollector(retriever=retriever)
    result = await collector.run_async(org_id="org_123", should_process=False)

    assert result == {"claims": [], "total_count": 0, "skipped": True}
    retriever.run_async.assert_not_called()


@pytest.mark.asyncio
async def test_unprocessed_claims_collector_paginates(stored_claims):
    """Collector should paginate across multiple pages."""

    async def run_async(org_id: str, batch_size: int, offset: int) -> dict:
        if offset == 0:
            return {
                "claims": stored_claims[:2],
                "has_more": True,
                "total_count": 3,
            }
        return {
            "claims": stored_claims[2:],
            "has_more": False,
            "total_count": 3,
        }

    retriever = MagicMock()
    retriever.run_async = AsyncMock(side_effect=run_async)

    collector = dcr.UnprocessedClaimsCollector(retriever=retriever)
    result = await collector.run_async(org_id="org_123", batch_size=2)

    assert result["claims"] == stored_claims
    assert result["total_count"] == 3
    assert result["skipped"] is False
    assert retriever.run_async.call_count == 2


@pytest.mark.asyncio
async def test_unprocessed_claims_collector_uses_sync(stored_claims):
    """Collector should support sync retrievers."""

    class SyncRetriever:
        def __init__(self):
            self.calls = 0

        def run(self, **_kwargs):
            self.calls += 1
            return {
                "claims": stored_claims,
                "has_more": False,
                "total_count": len(stored_claims),
            }

    retriever = SyncRetriever()
    collector = dcr.UnprocessedClaimsCollector(retriever=retriever)
    result = await collector.run_async(org_id="org_123", batch_size=2)

    assert result["claims"] == stored_claims
    assert result["total_count"] == len(stored_claims)
    assert retriever.calls == 1


@pytest.mark.asyncio
async def test_claims_processor_handles_empty_list():
    """ClaimsProcessor should return zeros for empty input."""
    processor = dcr.ClaimsProcessor()
    result = await processor.run_async([], connection_id="conn_1")

    assert result["processed_claims"] == 0
    assert result["successful_claims"] == 0
    assert result["failed_claims"] == 0
    assert result["results"] == []


@pytest.mark.asyncio
async def test_claims_processor_records_exception(stored_claims):
    """ClaimsProcessor should record failures on exceptions."""

    class DummyProcessor:
        async def run_async(self, claim, **_kwargs):
            if claim.claim_id == "stored_2":
                raise RuntimeError("unexpected")
            return {"claim_id": claim.claim_id, "status": "completed"}

    with patch(
        "app.pipelines.denied_claims_remediation.unified_claim_processor.UnifiedClaimProcessor",
        return_value=DummyProcessor(),
    ):
        processor = dcr.ClaimsProcessor()
        result = await processor.run_async(
            stored_claims,
            connection_id="conn_123",
        )

    assert result["processed_claims"] == 3
    assert result["failed_claims"] == 1

    failed_results = [r for r in result["results"] if r["status"] == "failed"]
    assert len(failed_results) == 1
    assert failed_results[0]["claim_id"] == "stored_2"
    assert failed_results[0]["error"] == "unexpected"


@pytest.mark.asyncio
async def test_claims_processor_isolates_unified_processor_failure(stored_claims):
    """ClaimsProcessor should isolate unified processor failure to one claim."""

    class DummyProcessor:
        def __init__(self):
            self._claim = None

        async def run_async(self, claim, **_kwargs):
            self._claim = claim
            if claim.claim_id == "stored_2":
                raise RuntimeError("sub-pipeline failed")
            return {"claim_id": claim.claim_id, "status": "completed"}

    with patch(
        "app.pipelines.denied_claims_remediation.unified_claim_processor.UnifiedClaimProcessor",
        DummyProcessor,
    ):
        processor = dcr.ClaimsProcessor()
        result = await processor.run_async(
            stored_claims,
            connection_id="conn_123",
            max_concurrent=2,
        )

    assert result["processed_claims"] == 3
    assert result["successful_claims"] == 2
    assert result["failed_claims"] == 1
    failed_results = [item for item in result["results"] if item["status"] == "failed"]
    assert len(failed_results) == 1
    assert failed_results[0]["claim_id"] == "stored_2"
    assert failed_results[0]["error"] == "sub-pipeline failed"


@pytest.mark.asyncio
async def test_pipeline_keeps_running_status_for_mixed_phase2_results():
    """Mixed phase-2 outcomes should keep the execution doc running mid-pipeline."""
    pipeline = dcr.DeniedClaimsRemediationPipeline()
    checkpoint_recorder = MagicMock()
    checkpoint_recorder.execution_id = "exec-123"
    checkpoint_recorder.record = AsyncMock()
    update_last_processed = AsyncMock()

    with (
        patch.object(
            pipeline, "_verify_connection_exists", AsyncMock(return_value=None)
        ),
        patch.object(
            pipeline, "_verify_icd10_corpus_exists", AsyncMock(return_value=None)
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.run_phase1",
            AsyncMock(return_value=_complete_phase1_result(has_claims=True)),
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.run_phase2",
            AsyncMock(
                return_value=Phase2ProcessingResult(
                    processed_claims=3,
                    successful_claims=2,
                    failed_claims=1,
                )
            ),
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.Phase2CheckpointRecorder.from_current_context",
            return_value=checkpoint_recorder,
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline._update_connection_last_processed",
            update_last_processed,
        ),
    ):
        result = await pipeline.run(connection_id="conn-1", org_id="org-1")

    assert result["status"] == "completed"
    update_last_processed.assert_awaited_once_with("conn-1")
    phase2_complete_call = checkpoint_recorder.record.await_args_list[-1]
    assert phase2_complete_call.args[0] == "phase2_complete"
    assert phase2_complete_call.kwargs["execution_status"] == ExecutionStatus.RUNNING


@pytest.mark.asyncio
async def test_pipeline_fails_before_phase2_when_phase1_enqueue_is_incomplete():
    """Incomplete phase-1 queueing should stop before phase 2 and watermark update."""
    pipeline = dcr.DeniedClaimsRemediationPipeline()
    checkpoint_recorder = MagicMock()
    checkpoint_recorder.execution_id = "exec-123"
    checkpoint_recorder.record = AsyncMock()
    update_last_processed = AsyncMock()
    run_phase2 = AsyncMock()

    with (
        patch.object(
            pipeline, "_verify_connection_exists", AsyncMock(return_value=None)
        ),
        patch.object(
            pipeline, "_verify_icd10_corpus_exists", AsyncMock(return_value=None)
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.run_phase1",
            AsyncMock(
                return_value={
                    "claims_presence_gate": {"has_claims": True},
                    "existing_claims_filter": {"filtered_claims": [object()]},
                    "claim_processing": {"stored_claims": []},
                }
            ),
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.run_phase2",
            run_phase2,
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.Phase2CheckpointRecorder.from_current_context",
            return_value=checkpoint_recorder,
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline._update_connection_last_processed",
            update_last_processed,
        ),
    ):
        result = await pipeline.run(connection_id="conn-1", org_id="org-1")

    assert result["status"] == "failed"
    assert "did not enqueue all filtered denied claims" in result["message"]
    run_phase2.assert_not_awaited()
    update_last_processed.assert_not_awaited()


@pytest.mark.asyncio
async def test_pipeline_updates_last_processed_for_successful_phase2_results():
    """All-success phase-2 results should advance the connection watermark."""
    pipeline = dcr.DeniedClaimsRemediationPipeline()
    checkpoint_recorder = MagicMock()
    checkpoint_recorder.execution_id = "exec-123"
    checkpoint_recorder.record = AsyncMock()
    update_last_processed = AsyncMock()

    with (
        patch.object(
            pipeline, "_verify_connection_exists", AsyncMock(return_value=None)
        ),
        patch.object(
            pipeline, "_verify_icd10_corpus_exists", AsyncMock(return_value=None)
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.run_phase1",
            AsyncMock(return_value=_complete_phase1_result(has_claims=True)),
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.run_phase2",
            AsyncMock(
                return_value=Phase2ProcessingResult(
                    processed_claims=3,
                    successful_claims=3,
                    failed_claims=0,
                )
            ),
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.Phase2CheckpointRecorder.from_current_context",
            return_value=checkpoint_recorder,
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline._update_connection_last_processed",
            update_last_processed,
        ),
    ):
        result = await pipeline.run(connection_id="conn-1", org_id="org-1")

    assert result["status"] == "completed"
    update_last_processed.assert_awaited_once_with("conn-1")


@pytest.mark.asyncio
async def test_pipeline_updates_last_processed_when_no_unprocessed_claims_remain():
    """A completed no-work run should still advance the scheduler watermark."""
    pipeline = dcr.DeniedClaimsRemediationPipeline()
    checkpoint_recorder = MagicMock()
    checkpoint_recorder.execution_id = "exec-123"
    checkpoint_recorder.record = AsyncMock()
    update_last_processed = AsyncMock()

    with (
        patch.object(
            pipeline, "_verify_connection_exists", AsyncMock(return_value=None)
        ),
        patch.object(
            pipeline, "_verify_icd10_corpus_exists", AsyncMock(return_value=None)
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.run_phase1",
            AsyncMock(return_value=_complete_phase1_result(has_claims=False)),
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.run_phase2",
            AsyncMock(
                return_value=Phase2ProcessingResult(
                    processed_claims=0,
                    successful_claims=0,
                    failed_claims=0,
                )
            ),
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.Phase2CheckpointRecorder.from_current_context",
            return_value=checkpoint_recorder,
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline._update_connection_last_processed",
            update_last_processed,
        ),
    ):
        result = await pipeline.run(connection_id="conn-1", org_id="org-1")

    assert result["status"] == "completed"
    update_last_processed.assert_awaited_once_with("conn-1")


@pytest.mark.asyncio
async def test_pipeline_marks_failed_when_all_phase2_claims_fail():
    """All-failure phase 2 results should be terminal failed, not left running."""
    pipeline = dcr.DeniedClaimsRemediationPipeline()
    checkpoint_recorder = MagicMock()
    checkpoint_recorder.execution_id = "exec-123"
    checkpoint_recorder.record = AsyncMock()
    update_last_processed = AsyncMock()

    with (
        patch.object(
            pipeline, "_verify_connection_exists", AsyncMock(return_value=None)
        ),
        patch.object(
            pipeline, "_verify_icd10_corpus_exists", AsyncMock(return_value=None)
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.run_phase1",
            AsyncMock(return_value=_complete_phase1_result(has_claims=True)),
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.run_phase2",
            AsyncMock(
                return_value=Phase2ProcessingResult(
                    processed_claims=2,
                    successful_claims=0,
                    failed_claims=2,
                )
            ),
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline.Phase2CheckpointRecorder.from_current_context",
            return_value=checkpoint_recorder,
        ),
        patch(
            "app.pipelines.denied_claims_remediation.pipeline._update_connection_last_processed",
            update_last_processed,
        ),
    ):
        result = await pipeline.run(connection_id="conn-1", org_id="org-1")

    assert result["status"] == "failed"
    assert result["message"] == "All phase 2 claims failed"
    update_last_processed.assert_not_awaited()
    phase2_complete_call = checkpoint_recorder.record.await_args_list[-1]
    assert phase2_complete_call.args[0] == "phase2_complete"
    assert phase2_complete_call.kwargs["execution_status"] == ExecutionStatus.FAILED

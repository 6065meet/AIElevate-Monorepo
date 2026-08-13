"""End-to-end tests: interrupted execution → snapshot → resume.

These tests exercise the complete pipeline lifecycle without using mocked
components for the core mechanism:

1. A two-stage Haystack pipeline is run inside ``execution_context``.
2. Stage 2 raises ``InterruptException`` on its first call.
3. The ``HaystackExecutionTracer`` / ``SnapshotCoordinator`` saves a
   resumable snapshot via ``SnapshotManager``.
4. The snapshot is read back (mirroring what ``resume_execution`` does).
5. The pipeline is re-run with the captured ``pipeline_inputs``; stage 2
   completes this time and the run succeeds.

The ``DataServiceClient`` and ``ExecutionRecorder`` are replaced with
in-memory fakes/mocks so the tests run without any external services.

Note on exception wrapping
--------------------------
When a Haystack component raises an exception from inside its ``run()``
method, Haystack wraps it in ``haystack.core.errors.PipelineRuntimeError``
before propagating it out of ``pipeline.run()``.  Our tracer's ``trace()``
context manager still sees the original ``InterruptException`` (before
Haystack wraps it), fires the snapshot save, and re-raises it; Haystack
then performs the wrapping.  ``_find_interrupt_in_chain`` walks
``__cause__`` / ``__context__`` so it detects the interrupt in either form.

Contrast this with the interrupt-check path in ``trace()`` itself (used
by ``InterruptController.should_stop()``): there the raise happens *before*
``yield span``, so Haystack never sees the component run at all and therefore
never wraps the exception.  The test in ``test_integration.py`` exercises
that path and catches ``InterruptException`` directly.
"""

from __future__ import annotations

from unittest.mock import AsyncMock, patch

import pytest
from haystack import Pipeline, component, tracing
from haystack.core.errors import PipelineRuntimeError
from library_ai_executions import ExecutionContext

from app.execution import InterruptException
from app.managers.snapshot_manager import SnapshotManager
from app.observability import HaystackExecutionTracer
from app.observability.execution_lifecycle import execution_context
from app.observability.haystack_tracer import _find_interrupt_in_chain

# ---------------------------------------------------------------------------
# In-memory fake for DataServiceClient
# ---------------------------------------------------------------------------


class FakeSnapshotStore:
    """Minimal DataServiceClient stand-in that keeps snapshots in memory."""

    def __init__(self) -> None:
        """Initialise the in-memory snapshot list."""
        self._snapshots: list[dict] = []

    async def create_document(self, index: str, doc: dict) -> dict:
        """Persist a document; snapshot documents are captured for assertions."""
        if index == "execution_snapshots":
            self._snapshots.append(doc)
        return {"doc_id": "snap-e2e-001", "_id": "snap-e2e-001"}

    async def update_document(self, *args, **kwargs) -> dict:
        """No-op update — execution record updates are handled by mocked recorder."""
        return {"result": "updated"}

    async def search_docs(self, index: str, query: dict) -> dict:
        """Return the last snapshot for any search against the snapshots index."""
        if index == "execution_snapshots" and self._snapshots:
            return {
                "hits": {
                    "hits": [{"_id": "snap-e2e-001", "_source": self._snapshots[-1]}]
                }
            }
        return {"hits": {"hits": []}}


# ---------------------------------------------------------------------------
# Test Haystack components
# ---------------------------------------------------------------------------


@component
class UpperCaseComponent:
    """Stage 1: transforms input text to upper case."""

    @component.output_types(value=str)
    def run(self, text: str) -> dict[str, str]:
        """Return text in upper case."""
        return {"value": text.upper()}


@component
class InterruptOnFirstCallComponent:
    """Stage 2: raises ``InterruptException`` on its first call only.

    This simulates a pipeline that is interrupted mid-execution; on
    subsequent calls (i.e. after resume) it completes normally.
    """

    def __init__(self) -> None:
        """Initialise call counter."""
        self._call_count = 0

    @component.output_types(result=str)
    def run(self, value: str) -> dict[str, str]:
        """Process value; interrupt on first attempt, succeed thereafter."""
        self._call_count += 1
        if self._call_count == 1:
            raise InterruptException("test interrupt — simulating mid-pipeline halt")
        return {"result": f"processed({value})"}


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture()
def store() -> FakeSnapshotStore:
    """Fresh in-memory snapshot store, isolated per test."""
    return FakeSnapshotStore()


@pytest.fixture()
def snapshot_manager(store: FakeSnapshotStore) -> SnapshotManager:
    """Real SnapshotManager wired to the in-memory store."""
    return SnapshotManager(data_client=store)


@pytest.fixture()
def two_stage_pipeline() -> Pipeline:
    """stage1 (uppercase) → stage2 (interruptible) pipeline.

    The same pipeline instance is intentionally reused across both stages of
    the test. This mirrors the production resume path: ``get_pipeline``
    returns a cached instance, so component state (including ``_call_count``)
    persists between the interrupted run and the resumed run.
    """
    pipeline = Pipeline()
    pipeline.add_component("stage1", UpperCaseComponent())
    pipeline.add_component("stage2", InterruptOnFirstCallComponent())
    pipeline.connect("stage1.value", "stage2.value")
    return pipeline


def _make_mock_recorder(execution_id: str) -> AsyncMock:
    """Return an AsyncMock ExecutionRecorder whose start_execution is pre-set."""
    mock_rec = AsyncMock()
    mock_rec.start_execution = AsyncMock(return_value=execution_id)
    return mock_rec


# ---------------------------------------------------------------------------
# E2E tests
# ---------------------------------------------------------------------------


class TestInterruptSnapshotResume:
    """End-to-end tests for the interrupt → snapshot → resume lifecycle."""

    @pytest.mark.asyncio
    async def test_interrupt_saves_snapshot_and_resume_completes(
        self,
        store: FakeSnapshotStore,
        snapshot_manager: SnapshotManager,
        two_stage_pipeline: Pipeline,
    ) -> None:
        """Full lifecycle: execute → interrupt → snapshot → resume.

        Stage 1 — interrupted run:
          The pipeline is started with ``pipeline_inputs`` captured via
          ``execution_context``.  ``stage2`` raises ``InterruptException``
          before completing.  The tracer's ``SnapshotCoordinator`` must
          save a resumable snapshot (containing ``pipeline_inputs``) to
          the fake store before ``execution_context`` exits.

        Stage 2 — resumed run:
          The snapshot's ``pipeline_inputs`` are read back, exactly as
          ``ExecutionManager.resume_execution`` does.  The pipeline is
          re-run with those inputs.  This time ``stage2`` succeeds,
          confirming the snapshot captured everything needed to replay
          the execution.
        """
        exec_id_1 = "exec-e2e-001"
        exec_id_2 = "exec-e2e-002"
        org_id = "org-e2e-test"
        pipeline_name = "test_e2e_pipeline"
        pipeline_inputs = {"stage1": {"text": "hello"}}

        tracer = HaystackExecutionTracer(snapshot_manager=snapshot_manager)
        tracing.enable_tracing(tracer)

        try:
            # ── Stage 1: interrupted run ─────────────────────────────────────

            ctx1 = ExecutionContext(
                execution_id=exec_id_1,
                organization_id=org_id,
                pipeline_name=pipeline_name,
            )

            with (
                patch(
                    "app.observability.haystack_tracer.ExecutionRecorder",
                    return_value=_make_mock_recorder(exec_id_1),
                ),
                pytest.raises(PipelineRuntimeError) as exc_info,
            ):
                # Haystack wraps component-raised exceptions in
                # PipelineRuntimeError; _find_interrupt_in_chain locates the
                # InterruptException in __context__ so the snapshot still fires.
                async with execution_context(ctx1, inputs=pipeline_inputs):
                    two_stage_pipeline.run(pipeline_inputs)

            assert _find_interrupt_in_chain(exc_info.value) is not None, (
                "InterruptException must be findable in the PipelineRuntimeError chain"
            )

            # The snapshot must be written before execution_context exits
            # because execution_lifecycle._drain_pending_recording_tasks()
            # awaits all in-flight recording tasks (including the snapshot
            # save) as part of its error-path cleanup.
            assert len(store._snapshots) == 1, (
                "Expected exactly one snapshot to be persisted after the interrupt; "
                f"got {len(store._snapshots)}"
            )
            saved_snapshot = store._snapshots[0]

            assert saved_snapshot["execution_id"] == exec_id_1
            assert saved_snapshot["pipeline_inputs"] == pipeline_inputs, (
                "Snapshot must capture the original pipeline_inputs so the "
                "execution can be replayed on resume."
            )
            assert saved_snapshot["resumable"] is True

            # ── Stage 2: resumed run ─────────────────────────────────────────

            # Mirror what ExecutionManager.resume_execution does:
            # read pipeline_inputs from the persisted snapshot.
            resume_inputs = saved_snapshot["pipeline_inputs"]

            ctx2 = ExecutionContext(
                execution_id=exec_id_2,
                organization_id=org_id,
                pipeline_name=pipeline_name,
            )

            with patch(
                "app.observability.haystack_tracer.ExecutionRecorder",
                return_value=_make_mock_recorder(exec_id_2),
            ):
                async with execution_context(ctx2, inputs=resume_inputs):
                    result = two_stage_pipeline.run(resume_inputs)

            # stage2._call_count is now 2 (first call interrupted; second succeeds).
            assert "stage2" in result, "stage2 produced no output on resume"
            assert result["stage2"]["result"] == "processed(HELLO)", (
                "Resumed pipeline should produce the expected output: "
                "stage1 upper-cased 'hello' → 'HELLO', then stage2 wrapped it."
            )

        finally:
            tracing.disable_tracing()

    @pytest.mark.asyncio
    async def test_no_snapshot_when_pipeline_inputs_not_captured(
        self,
        store: FakeSnapshotStore,
        snapshot_manager: SnapshotManager,
        two_stage_pipeline: Pipeline,
    ) -> None:
        """Snapshot is NOT written when execution_context receives no inputs.

        ``pipeline_inputs`` is the sole gate for the snapshot write.  When it
        is empty (e.g. execution_context was called without ``inputs=``), the
        guard in ``SnapshotCoordinator.save_snapshot_from_exception`` skips
        the write so that resume_execution correctly returns 404 instead of
        trying to replay an empty input set.

        This test reinforces the fix made to the skip guard — replacing the
        original ``if not completed and not component_outputs:`` with
        ``if not pipeline_inputs:``.
        """
        exec_id = "exec-e2e-no-inputs"
        ctx = ExecutionContext(
            execution_id=exec_id,
            organization_id="org-e2e-test",
            pipeline_name="test_e2e_pipeline",
        )

        tracer = HaystackExecutionTracer(snapshot_manager=snapshot_manager)
        tracing.enable_tracing(tracer)

        try:
            with (
                patch(
                    "app.observability.haystack_tracer.ExecutionRecorder",
                    return_value=_make_mock_recorder(exec_id),
                ),
                pytest.raises(PipelineRuntimeError),
            ):
                # Deliberately omit inputs= so pipeline_inputs ContextVar is {}
                async with execution_context(ctx):
                    two_stage_pipeline.run({"stage1": {"text": "hello"}})

        finally:
            tracing.disable_tracing()

        assert len(store._snapshots) == 0, (
            "No snapshot should be saved when pipeline_inputs were not captured "
            "via execution_context(inputs=...). "
            f"Got {len(store._snapshots)} snapshot(s)."
        )

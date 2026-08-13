"""Tests for Zone 3 Audit Domain Models."""
from datetime import datetime, timezone

from app.models.domain.audit import (
    ClaimLogEvent,
    ClaimProcessing,
    Execution,
    ExecutionSnapshot,
    ExecutionStep,
    Icd10CorpusDocument,
    Icd10CorpusMetadata,
    PlanCorpusDocument,
    PlanCorpusMetadata,
)


def test_execution_model_instantiation():
    """Test that Execution can be instantiated with default fields."""
    execution = Execution(
        organization_id="org-1",
        pipeline_name="pipeline",
        last_step_id="step-1",
        nodes_passed=1,
        last_step_name="done",
        status="success",
        payload={"status": "success"},
    )
    assert execution.__tablename__ == "execution"
    assert hasattr(execution, "id")
    assert execution.organization_id == "org-1"
    assert execution.payload == {"status": "success"}
    assert execution.steps == []
    assert execution.snapshots == []
    assert execution.events == []


def test_execution_step_model_instantiation():
    """Test that ExecutionStep can be instantiated."""
    exec_id = "LS_tBJ8Bk5ksxmNptmt0"
    step = ExecutionStep(
        execution_id=exec_id,
        organization_id="org-1",
        step_uuid="step-uuid",
        step_name="formatter",
        status="success",
        payload={"step_name": "formatter"},
    )
    assert step.__tablename__ == "execution_step"
    assert step.execution_id == exec_id
    assert step.step_uuid == "step-uuid"
    assert step.payload == {"step_name": "formatter"}


def test_execution_snapshot_model_instantiation():
    """Test that ExecutionSnapshot stores workflow snapshot payload fields."""
    exec_id = "LS_tBJ8Bk5ksxmNptmt0"
    mock_snapshot = {"pipeline_version": "1.0", "state": "success"}
    payload = {
        "execution_id": exec_id,
        "organization_id": "org-1",
        "pipeline_name": "pipeline",
        "pipeline_inputs": {"org_id": "org-1"},
    }

    snapshot = ExecutionSnapshot(
        execution_id=exec_id,
        organization_id="org-1",
        pipeline_name="pipeline",
        snapshot_version="1.0.0",
        interrupt_reason="manual",
        resumable=True,
        haystack_native_snapshot=mock_snapshot,
        completed_components=["phase1"],
        component_outputs={"phase1": {"ok": True}},
        pipeline_inputs={"org_id": "org-1"},
        snapshot_metadata={"nodes_completed": 1},
        resume_attempts=0,
        payload=payload,
    )
    assert snapshot.__tablename__ == "execution_snapshot"
    assert snapshot.execution_id == exec_id
    assert snapshot.organization_id == "org-1"
    assert snapshot.haystack_native_snapshot == mock_snapshot
    assert snapshot.pipeline_inputs == {"org_id": "org-1"}
    assert snapshot.payload == payload


def test_claim_processing_model_instantiation():
    """Test that ClaimProcessing stores typed queue fields."""
    now = datetime.now(timezone.utc)

    claim_processing = ClaimProcessing(
        claim_id="claim-1",
        org_id="org-1",
        claim_create_timestamp=now,
        denial_timestamp=now,
        trans_id="trans-1",
        status="not_started",
        stored_at=now,
        processing_result={"ok": True},
    )

    assert claim_processing.__tablename__ == "claim_processing"
    assert claim_processing.claim_id == "claim-1"
    assert claim_processing.org_id == "org-1"
    assert claim_processing.status == "not_started"
    assert claim_processing.processing_result == {"ok": True}


def test_claim_processing_unique_constraint():
    """ClaimProcessing is unique per organization and claim."""
    constraint = next(
        constraint
        for constraint in ClaimProcessing.__table__.constraints
        if constraint.name == "uq_claim_processing_org_claim"
    )

    assert [column.name for column in constraint.columns] == ["org_id", "claim_id"]


def test_claim_log_event_model_instantiation():
    """Test that ClaimLogEvent handles composite PK and JSONB."""
    exec_id = "LS_tBJ8Bk5ksxmNptmt0"
    now = datetime.now(timezone.utc)
    mock_io = {"input": "test", "output": "test"}
    mock_process = {"status": "done"}
    mock_meta = {"duration": 1.5}

    event = ClaimLogEvent(
        created_at=now,
        execution_id=exec_id,
        input_output=mock_io,
        process_data=mock_process,
        execution_metadata=mock_meta,
    )

    assert event.__tablename__ == "claim_log_event"
    assert event.created_at == now
    assert event.execution_id == exec_id
    assert event.input_output == mock_io
    assert event.process_data == mock_process
    assert event.execution_metadata == mock_meta

    # Check table args for partitioning
    assert (
        ClaimLogEvent.__table_args__["postgresql_partition_by"] == "RANGE (created_at)"
    )


def test_plan_corpus_models_instantiation():
    """Test plan corpus metadata and document models."""
    metadata = PlanCorpusMetadata(
        status="COMPLETE",
        total_plans_to_process=2,
        total_plans_processed=2,
        payload={"status": "COMPLETE"},
    )
    document = PlanCorpusDocument(
        original_id="plan-1",
        payload={"original_id": "plan-1"},
    )

    assert metadata.__tablename__ == "plan_corpus_metadata"
    assert metadata.status == "COMPLETE"
    assert document.__tablename__ == "plan_corpus_document"
    assert document.original_id == "plan-1"


def test_icd10_corpus_models_instantiation():
    """Test ICD-10 corpus metadata and document models."""
    metadata = Icd10CorpusMetadata(
        fiscal_year="2026",
        status="COMPLETE",
        rerun_required=False,
        payload={"fiscal_year": "2026"},
    )
    document = Icd10CorpusDocument(
        corpus_type="codes",
        fiscal_year="2026",
        run_id="run-1",
        is_active=True,
        payload={"code": "A00"},
    )

    assert metadata.__tablename__ == "icd10_corpus_metadata"
    assert metadata.fiscal_year == "2026"
    assert document.__tablename__ == "icd10_corpus_document"
    assert document.corpus_type == "codes"

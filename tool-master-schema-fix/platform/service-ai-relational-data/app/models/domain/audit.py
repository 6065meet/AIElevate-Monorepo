"""Explicit SQLAlchemy models for the Zone 3 Audit/Observability Domain."""

import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import BaseModel, TimestampMixin


class Execution(BaseModel, TimestampMixin):
    """SQLAlchemy model for pipeline Execution."""

    __tablename__ = "execution"

    id: Mapped[str] = mapped_column(String(255), primary_key=True)
    organization_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    claim_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    pipeline_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    last_step_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    nodes_passed: Mapped[int | None] = mapped_column(Integer, nullable=True)
    last_step_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    last_component_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    start_time: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    end_time: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    parent_execution_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    root_execution_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    errors: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    payload: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    steps: Mapped[list["ExecutionStep"]] = relationship(
        back_populates="execution", cascade="all, delete-orphan"
    )
    snapshots: Mapped[list["ExecutionSnapshot"]] = relationship(
        back_populates="execution", cascade="all, delete-orphan"
    )
    events: Mapped[list["ClaimLogEvent"]] = relationship(
        back_populates="execution", cascade="all, delete-orphan"
    )


class ExecutionStep(BaseModel, TimestampMixin):
    """SQLAlchemy model for ExecutionStep."""

    __tablename__ = "execution_step"

    execution_id: Mapped[str] = mapped_column(
        String(255), ForeignKey("execution.id")
    )
    organization_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    claim_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    pipeline_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    step_uuid: Mapped[str | None] = mapped_column(String(255), nullable=True)
    step_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    component_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    timestamp: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    payload: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    execution: Mapped[Optional["Execution"]] = relationship(back_populates="steps")


class ExecutionSnapshot(BaseModel, TimestampMixin):
    """SQLAlchemy model for ExecutionSnapshot."""

    __tablename__ = "execution_snapshot"

    execution_id: Mapped[str] = mapped_column(
        String(255), ForeignKey("execution.id")
    )
    organization_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    pipeline_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    claim_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    snapshot_version: Mapped[str | None] = mapped_column(String(50), nullable=True)
    snapshot_timestamp: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    interrupt_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    resumable: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    pipeline_topology_hash: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )
    last_completed_component: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )
    haystack_native_snapshot: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    completed_components: Mapped[list | None] = mapped_column(JSONB, nullable=True)
    component_outputs: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    pipeline_inputs: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    snapshot_metadata: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    resume_attempts: Mapped[int | None] = mapped_column(Integer, nullable=True)
    last_resume_attempt: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    payload: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    execution: Mapped[Optional["Execution"]] = relationship(back_populates="snapshots")


class ClaimProcessing(BaseModel, TimestampMixin):
    """SQLAlchemy model for denied-claim processing queue entries."""

    __tablename__ = "claim_processing"
    __table_args__ = (
        UniqueConstraint("org_id", "claim_id", name="uq_claim_processing_org_claim"),
    )

    claim_id: Mapped[str] = mapped_column(String(255), nullable=False)
    org_id: Mapped[str] = mapped_column(String(255), nullable=False)
    claim_create_timestamp: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    denial_timestamp: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    trans_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    stored_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    processed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    processing_result: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)


class ClaimLogEvent(BaseModel):
    """SQLAlchemy model for ClaimLogEvent.

    This table is partitioned by month based on created_at.
    """

    __tablename__ = "claim_log_event"
    __table_args__ = {"postgresql_partition_by": "RANGE (created_at)"}

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), primary_key=True
    )

    execution_id: Mapped[str | None] = mapped_column(
        String(255), ForeignKey("execution.id")
    )

    input_output: Mapped[dict | None] = mapped_column(JSONB)
    process_data: Mapped[dict | None] = mapped_column(JSONB)
    execution_metadata: Mapped[dict | None] = mapped_column(JSONB)

    execution: Mapped[Optional["Execution"]] = relationship(back_populates="events")


class PlanCorpusMetadata(BaseModel):
    """SQLAlchemy model for plan corpus build metadata."""

    __tablename__ = "plan_corpus_metadata"

    status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    start_time: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    end_time: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    duration_seconds: Mapped[float | None] = mapped_column(nullable=True)
    total_plans_to_process: Mapped[int | None] = mapped_column(Integer, nullable=True)
    total_plans_processed: Mapped[int | None] = mapped_column(Integer, nullable=True)
    payload: Mapped[dict | None] = mapped_column(JSONB, nullable=True)


class PlanCorpusDocument(BaseModel, TimestampMixin):
    """SQLAlchemy model for indexed plan corpus documents."""

    __tablename__ = "plan_corpus_document"

    original_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    payload: Mapped[dict | None] = mapped_column(JSONB, nullable=True)


class Icd10CorpusMetadata(BaseModel):
    """SQLAlchemy model for ICD-10 corpus build metadata."""

    __tablename__ = "icd10_corpus_metadata"

    fiscal_year: Mapped[str] = mapped_column(String(10))
    status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    start_time: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    end_time: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    duration_seconds: Mapped[float | None] = mapped_column(nullable=True)
    rerun_required: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    rerun_reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    schema_revision: Mapped[str | None] = mapped_column(String(255), nullable=True)
    payload: Mapped[dict | None] = mapped_column(JSONB, nullable=True)


class Icd10CorpusDocument(BaseModel, TimestampMixin):
    """SQLAlchemy model for ICD-10 corpus documents."""

    __tablename__ = "icd10_corpus_document"

    corpus_type: Mapped[str] = mapped_column(String(50))
    fiscal_year: Mapped[str] = mapped_column(String(10))
    run_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_active: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    payload: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

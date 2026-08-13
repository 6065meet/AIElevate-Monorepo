"""add executor relational fields

Revision ID: 8a6f0d2b4c91
Revises: 5f7a1dbf2c3d
Create Date: 2026-06-17

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "8a6f0d2b4c91"
down_revision: str | None = "5f7a1dbf2c3d"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _tables() -> set[str]:
    return set(sa.inspect(op.get_bind()).get_table_names())


def _columns(table_name: str) -> set[str]:
    inspector = sa.inspect(op.get_bind())
    return {column["name"] for column in inspector.get_columns(table_name)}


def _add_column_if_missing(table_name: str, column: sa.Column) -> None:
    if column.name not in _columns(table_name):
        op.add_column(table_name, column)


def upgrade() -> None:
    """Add fields and tables needed by service-ai-executor relational mode."""
    if "notes" not in _columns("organization"):
        op.add_column("organization", sa.Column("notes", sa.Boolean(), nullable=True))

    execution_columns: list[sa.Column] = [
        sa.Column("organization_id", sa.String(length=255), nullable=True),
        sa.Column("claim_id", sa.String(length=255), nullable=True),
        sa.Column("pipeline_name", sa.String(length=255), nullable=True),
        sa.Column("last_step_id", sa.String(length=255), nullable=True),
        sa.Column("nodes_passed", sa.Integer(), nullable=True),
        sa.Column("last_step_name", sa.String(length=255), nullable=True),
        sa.Column("last_component_name", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=True),
        sa.Column("start_time", sa.DateTime(timezone=True), nullable=True),
        sa.Column("end_time", sa.DateTime(timezone=True), nullable=True),
        sa.Column("parent_execution_id", sa.String(length=255), nullable=True),
        sa.Column("root_execution_id", sa.String(length=255), nullable=True),
        sa.Column("errors", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("payload", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    ]
    for column in execution_columns:
        _add_column_if_missing("execution", column)

    execution_step_columns: list[sa.Column] = [
        sa.Column("organization_id", sa.String(length=255), nullable=True),
        sa.Column("claim_id", sa.String(length=255), nullable=True),
        sa.Column("pipeline_name", sa.String(length=255), nullable=True),
        sa.Column("step_uuid", sa.String(length=255), nullable=True),
        sa.Column("step_name", sa.String(length=255), nullable=True),
        sa.Column("component_name", sa.String(length=255), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=True),
        sa.Column("timestamp", sa.DateTime(timezone=True), nullable=True),
        sa.Column("payload", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    ]
    for column in execution_step_columns:
        _add_column_if_missing("execution_step", column)

    existing_tables = _tables()
    if "plan_corpus_metadata" not in existing_tables:
        op.create_table(
            "plan_corpus_metadata",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("status", sa.String(length=50), nullable=True),
            sa.Column("start_time", sa.DateTime(timezone=True), nullable=True),
            sa.Column("end_time", sa.DateTime(timezone=True), nullable=True),
            sa.Column("duration_seconds", sa.Float(), nullable=True),
            sa.Column("total_plans_to_process", sa.Integer(), nullable=True),
            sa.Column("total_plans_processed", sa.Integer(), nullable=True),
            sa.Column("payload", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )

    if "plan_corpus_document" not in existing_tables:
        op.create_table(
            "plan_corpus_document",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("original_id", sa.String(length=255), nullable=True),
            sa.Column("payload", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )

    if "icd10_corpus_metadata" not in existing_tables:
        op.create_table(
            "icd10_corpus_metadata",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("fiscal_year", sa.String(length=10), nullable=False),
            sa.Column("status", sa.String(length=50), nullable=True),
            sa.Column("start_time", sa.DateTime(timezone=True), nullable=True),
            sa.Column("end_time", sa.DateTime(timezone=True), nullable=True),
            sa.Column("duration_seconds", sa.Float(), nullable=True),
            sa.Column("rerun_required", sa.Boolean(), nullable=True),
            sa.Column("rerun_reason", sa.String(length=255), nullable=True),
            sa.Column("schema_revision", sa.String(length=255), nullable=True),
            sa.Column("payload", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )

    if "icd10_corpus_document" not in existing_tables:
        op.create_table(
            "icd10_corpus_document",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("corpus_type", sa.String(length=50), nullable=False),
            sa.Column("fiscal_year", sa.String(length=10), nullable=False),
            sa.Column("run_id", sa.String(length=255), nullable=True),
            sa.Column("is_active", sa.Boolean(), nullable=True),
            sa.Column("payload", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )


def downgrade() -> None:
    """Remove executor relational fields and tables."""
    for table_name in (
        "icd10_corpus_document",
        "icd10_corpus_metadata",
        "plan_corpus_document",
        "plan_corpus_metadata",
    ):
        if table_name in _tables():
            op.drop_table(table_name)

    execution_step_columns = _columns("execution_step")
    for column in (
        "payload",
        "timestamp",
        "status",
        "description",
        "component_name",
        "step_name",
        "step_uuid",
        "pipeline_name",
        "claim_id",
        "organization_id",
    ):
        if column in execution_step_columns:
            op.drop_column("execution_step", column)

    execution_columns = _columns("execution")
    for column in (
        "payload",
        "errors",
        "root_execution_id",
        "parent_execution_id",
        "end_time",
        "start_time",
        "status",
        "last_component_name",
        "last_step_name",
        "nodes_passed",
        "last_step_id",
        "pipeline_name",
        "claim_id",
        "organization_id",
    ):
        if column in execution_columns:
            op.drop_column("execution", column)

    if "notes" in _columns("organization"):
        op.drop_column("organization", "notes")

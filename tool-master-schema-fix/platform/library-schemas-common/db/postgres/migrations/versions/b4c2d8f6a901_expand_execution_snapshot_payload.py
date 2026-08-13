"""Expand workflow relational audit payloads

Revision ID: b4c2d8f6a901
Revises: 0297aaf400a4
Create Date: 2026-06-26

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "b4c2d8f6a901"
down_revision: str | None = "0297aaf400a4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _columns(table_name: str) -> set[str]:
    inspector = sa.inspect(op.get_bind())
    return {column["name"] for column in inspector.get_columns(table_name)}


def _unique_constraints(table_name: str) -> set[str]:
    inspector = sa.inspect(op.get_bind())
    return {
        constraint["name"]
        for constraint in inspector.get_unique_constraints(table_name)
        if constraint.get("name")
    }


def _add_column_if_missing(table_name: str, column: sa.Column) -> None:
    if column.name not in _columns(table_name):
        op.add_column(table_name, column)


def _claim_processing_columns() -> list[sa.Column]:
    return [
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "claim_id",
            sa.String(length=255),
            nullable=False,
            server_default="",
        ),
        sa.Column(
            "org_id",
            sa.String(length=255),
            nullable=False,
            server_default="",
        ),
        sa.Column(
            "claim_create_timestamp",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
        sa.Column("denial_timestamp", sa.DateTime(timezone=True), nullable=True),
        sa.Column("trans_id", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=True),
        sa.Column("stored_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "processing_result",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
        sa.Column("error", sa.Text(), nullable=True),
    ]


def _clear_claim_processing_repair_defaults() -> None:
    for column_name in ("claim_id", "org_id"):
        op.alter_column(
            "claim_processing",
            column_name,
            existing_type=sa.String(length=255),
            server_default=None,
        )


def _dedupe_claim_processing_rows() -> None:
    op.execute(
        sa.text(
            """
            WITH ranked AS (
                SELECT
                    id,
                    row_number() OVER (
                        PARTITION BY org_id, claim_id
                        ORDER BY
                            CASE
                                WHEN status = 'completed' THEN 0
                                WHEN processing_result IS NOT NULL THEN 1
                                WHEN status = 'failed' THEN 2
                                WHEN status = 'in_progress' THEN 3
                                WHEN status = 'not_started' THEN 4
                                ELSE 5
                            END,
                            processed_at DESC NULLS LAST,
                            updated_at DESC NULLS LAST,
                            created_at DESC NULLS LAST,
                            id::text DESC
                    ) AS row_rank
                FROM claim_processing
            )
            DELETE FROM claim_processing
            WHERE id IN (
                SELECT id FROM ranked WHERE row_rank > 1
            )
            """
        )
    )


def upgrade() -> None:
    """Add fields needed to round-trip workflow execution snapshots."""
    inspector = sa.inspect(op.get_bind())
    existing_tables = inspector.get_table_names()

    snapshot_columns: list[sa.Column] = [
        sa.Column("organization_id", sa.String(length=255), nullable=True),
        sa.Column("pipeline_name", sa.String(length=255), nullable=True),
        sa.Column("claim_id", sa.String(length=255), nullable=True),
        sa.Column("snapshot_version", sa.String(length=50), nullable=True),
        sa.Column("snapshot_timestamp", sa.DateTime(timezone=True), nullable=True),
        sa.Column("interrupt_reason", sa.Text(), nullable=True),
        sa.Column("resumable", sa.Boolean(), nullable=True),
        sa.Column("pipeline_topology_hash", sa.String(length=255), nullable=True),
        sa.Column("last_completed_component", sa.String(length=255), nullable=True),
        sa.Column(
            "completed_components",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
        sa.Column(
            "component_outputs",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
        sa.Column(
            "pipeline_inputs",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
        sa.Column(
            "snapshot_metadata",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
        sa.Column("resume_attempts", sa.Integer(), nullable=True),
        sa.Column("last_resume_attempt", sa.DateTime(timezone=True), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("payload", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    ]
    for column in snapshot_columns:
        _add_column_if_missing("execution_snapshot", column)

    if "claim_processing" not in existing_tables:
        op.create_table(
            "claim_processing",
            *_claim_processing_columns(),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint(
                "org_id",
                "claim_id",
                name="uq_claim_processing_org_claim",
            ),
        )
        _clear_claim_processing_repair_defaults()
        return

    for column in _claim_processing_columns():
        _add_column_if_missing("claim_processing", column)

    if "payload" in _columns("claim_processing"):
        op.drop_column("claim_processing", "payload")

    if "uq_claim_processing_org_claim" not in _unique_constraints("claim_processing"):
        _dedupe_claim_processing_rows()
        op.create_unique_constraint(
            "uq_claim_processing_org_claim",
            "claim_processing",
            ["org_id", "claim_id"],
        )

    _clear_claim_processing_repair_defaults()


def downgrade() -> None:
    """Remove expanded execution snapshot fields."""
    if "claim_processing" in sa.inspect(op.get_bind()).get_table_names():
        op.drop_table("claim_processing")

    existing_columns = _columns("execution_snapshot")
    for column in (
        "payload",
        "expires_at",
        "last_resume_attempt",
        "resume_attempts",
        "snapshot_metadata",
        "pipeline_inputs",
        "component_outputs",
        "completed_components",
        "last_completed_component",
        "pipeline_topology_hash",
        "resumable",
        "interrupt_reason",
        "snapshot_timestamp",
        "snapshot_version",
        "claim_id",
        "pipeline_name",
        "organization_id",
    ):
        if column in existing_columns:
            op.drop_column("execution_snapshot", column)

"""add connection manager fields

Revision ID: 5f7a1dbf2c3d
Revises: 5ae96a1be93c
Create Date: 2026-06-15

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "5f7a1dbf2c3d"
down_revision: str | None = "5ae96a1be93c"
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


def upgrade() -> None:
    """Add fields needed by service-ai-connection-manager."""
    organization_columns = _columns("organization")
    if "status" not in organization_columns:
        op.add_column(
            "organization",
            sa.Column("status", sa.String(length=50), nullable=True),
        )

    connection_columns = _columns("connection")
    if "frequency" not in connection_columns:
        op.add_column(
            "connection",
            sa.Column("frequency", sa.String(length=50), nullable=True),
        )
    if "time" not in connection_columns:
        op.add_column(
            "connection",
            sa.Column("time", sa.String(length=50), nullable=True),
        )
    if "error" not in connection_columns:
        op.add_column("connection", sa.Column("error", sa.Text(), nullable=True))
    if "last_processed_at" not in connection_columns:
        op.add_column(
            "connection",
            sa.Column("last_processed_at", sa.DateTime(timezone=True), nullable=True),
        )
    if "last_workflow_run_id" not in connection_columns:
        op.add_column(
            "connection",
            sa.Column("last_workflow_run_id", sa.String(length=255), nullable=True),
        )
    if "created_at" not in connection_columns:
        op.add_column(
            "connection",
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
        )
    if "updated_at" not in connection_columns:
        op.add_column(
            "connection",
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        )

    constraints = _unique_constraints("organization_connection")
    if "uq_organization_connection_org_connection" not in constraints:
        op.create_unique_constraint(
            "uq_organization_connection_org_connection",
            "organization_connection",
            ["organization_id", "connection_id"],
        )


def downgrade() -> None:
    """Remove connection manager fields."""
    constraints = _unique_constraints("organization_connection")
    if "uq_organization_connection_org_connection" in constraints:
        op.drop_constraint(
            "uq_organization_connection_org_connection",
            "organization_connection",
            type_="unique",
        )

    connection_columns = _columns("connection")
    for column in (
        "updated_at",
        "created_at",
        "last_workflow_run_id",
        "last_processed_at",
        "error",
        "time",
        "frequency",
    ):
        if column in connection_columns:
            op.drop_column("connection", column)

    organization_columns = _columns("organization")
    if "status" in organization_columns:
        op.drop_column("organization", "status")

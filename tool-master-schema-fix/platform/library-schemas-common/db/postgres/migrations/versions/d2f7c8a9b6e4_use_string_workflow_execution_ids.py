"""Use string IDs for workflow execution audit tables

Revision ID: d2f7c8a9b6e4
Revises: b4c2d8f6a901
Create Date: 2026-06-26

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d2f7c8a9b6e4"
down_revision: str | None = "b4c2d8f6a901"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _tables() -> set[str]:
    return set(sa.inspect(op.get_bind()).get_table_names())


def _drop_execution_fks() -> list[tuple[str, str]]:
    inspector = sa.inspect(op.get_bind())
    dropped: list[tuple[str, str]] = []
    for table_name in ("execution_step", "execution_snapshot", "claim_log_event"):
        if table_name not in _tables():
            continue
        for fk in inspector.get_foreign_keys(table_name):
            if fk.get("referred_table") == "execution" and fk.get(
                "constrained_columns"
            ) == ["execution_id"]:
                name = fk.get("name")
                if name:
                    op.drop_constraint(name, table_name, type_="foreignkey")
                    dropped.append((table_name, name))
    return dropped


def _create_execution_fks() -> None:
    for table_name in ("execution_step", "execution_snapshot", "claim_log_event"):
        if table_name in _tables():
            op.create_foreign_key(
                f"{table_name}_execution_id_fkey",
                table_name,
                "execution",
                ["execution_id"],
                ["id"],
            )


def upgrade() -> None:
    """Convert workflow execution IDs from UUIDs to opaque strings."""
    _drop_execution_fks()

    op.alter_column(
        "execution",
        "id",
        existing_type=sa.UUID(),
        type_=sa.String(length=255),
        existing_nullable=False,
        postgresql_using="id::text",
    )

    for table_name in ("execution_step", "execution_snapshot", "claim_log_event"):
        if table_name in _tables():
            op.alter_column(
                table_name,
                "execution_id",
                existing_type=sa.UUID(),
                type_=sa.String(length=255),
                existing_nullable=(table_name == "claim_log_event"),
                postgresql_using="execution_id::text",
            )

    _create_execution_fks()


def downgrade() -> None:
    """Convert workflow execution IDs back to UUIDs."""
    _drop_execution_fks()

    for table_name in ("claim_log_event", "execution_snapshot", "execution_step"):
        if table_name in _tables():
            op.alter_column(
                table_name,
                "execution_id",
                existing_type=sa.String(length=255),
                type_=sa.UUID(),
                existing_nullable=(table_name == "claim_log_event"),
                postgresql_using="execution_id::uuid",
            )

    op.alter_column(
        "execution",
        "id",
        existing_type=sa.String(length=255),
        type_=sa.UUID(),
        existing_nullable=False,
        postgresql_using="id::uuid",
    )

    _create_execution_fks()

"""Add contract modifier and provision association tables

Revision ID: 6f4b7c2e9a10
Revises: d2f7c8a9b6e4
Create Date: 2026-07-07 00:00:00.000000

"""

from typing import Sequence

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = "6f4b7c2e9a10"
down_revision: str | None = "d2f7c8a9b6e4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "contract_modifier",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
        ),
        sa.Column("external_id", sa.String(length=255), nullable=True),
        sa.Column("contract_id", sa.String(length=255), nullable=True),
        sa.Column("name", sa.String(length=255), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "contract_id",
            "external_id",
            name="uq_contract_modifier_contract_external",
        ),
    )
    op.create_index(
        op.f("ix_contract_modifier_contract_id"),
        "contract_modifier",
        ["contract_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_contract_modifier_external_id"),
        "contract_modifier",
        ["external_id"],
        unique=False,
    )

    op.create_table(
        "contract_provision",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            nullable=False,
        ),
        sa.Column("external_id", sa.String(length=255), nullable=True),
        sa.Column("contract_id", sa.String(length=255), nullable=True),
        sa.Column("name", sa.String(length=255), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "contract_id",
            "external_id",
            name="uq_contract_provision_contract_external",
        ),
    )
    op.create_index(
        op.f("ix_contract_provision_contract_id"),
        "contract_provision",
        ["contract_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_contract_provision_external_id"),
        "contract_provision",
        ["external_id"],
        unique=False,
    )

    op.create_table(
        "claim_modifier",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("claim_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("modifier_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(["claim_id"], ["claim.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["modifier_id"], ["contract_modifier.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("claim_id", "modifier_id", name="uq_claim_modifier_pair"),
    )
    op.create_index(
        op.f("ix_claim_modifier_claim_id"),
        "claim_modifier",
        ["claim_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_claim_modifier_modifier_id"),
        "claim_modifier",
        ["modifier_id"],
        unique=False,
    )

    op.create_table(
        "claim_provision",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("claim_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("provision_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(["claim_id"], ["claim.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["provision_id"], ["contract_provision.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "claim_id", "provision_id", name="uq_claim_provision_pair"
        ),
    )
    op.create_index(
        op.f("ix_claim_provision_claim_id"),
        "claim_provision",
        ["claim_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_claim_provision_provision_id"),
        "claim_provision",
        ["provision_id"],
        unique=False,
    )

    op.create_table(
        "claim_service_modifier",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("claim_service_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("modifier_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["claim_service_id"], ["claim_service.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["modifier_id"], ["contract_modifier.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "claim_service_id",
            "modifier_id",
            name="uq_claim_service_modifier_pair",
        ),
    )
    op.create_index(
        op.f("ix_claim_service_modifier_claim_service_id"),
        "claim_service_modifier",
        ["claim_service_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_claim_service_modifier_modifier_id"),
        "claim_service_modifier",
        ["modifier_id"],
        unique=False,
    )

    op.create_table(
        "claim_service_provision",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("claim_service_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("provision_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["claim_service_id"], ["claim_service.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["provision_id"], ["contract_provision.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "claim_service_id",
            "provision_id",
            name="uq_claim_service_provision_pair",
        ),
    )
    op.create_index(
        op.f("ix_claim_service_provision_claim_service_id"),
        "claim_service_provision",
        ["claim_service_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_claim_service_provision_provision_id"),
        "claim_service_provision",
        ["provision_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        op.f("ix_claim_service_provision_provision_id"),
        table_name="claim_service_provision",
    )
    op.drop_index(
        op.f("ix_claim_service_provision_claim_service_id"),
        table_name="claim_service_provision",
    )
    op.drop_table("claim_service_provision")

    op.drop_index(
        op.f("ix_claim_service_modifier_modifier_id"),
        table_name="claim_service_modifier",
    )
    op.drop_index(
        op.f("ix_claim_service_modifier_claim_service_id"),
        table_name="claim_service_modifier",
    )
    op.drop_table("claim_service_modifier")

    op.drop_index(op.f("ix_claim_provision_provision_id"), table_name="claim_provision")
    op.drop_index(op.f("ix_claim_provision_claim_id"), table_name="claim_provision")
    op.drop_table("claim_provision")

    op.drop_index(op.f("ix_claim_modifier_modifier_id"), table_name="claim_modifier")
    op.drop_index(op.f("ix_claim_modifier_claim_id"), table_name="claim_modifier")
    op.drop_table("claim_modifier")

    op.drop_index(
        op.f("ix_contract_provision_external_id"),
        table_name="contract_provision",
    )
    op.drop_index(
        op.f("ix_contract_provision_contract_id"),
        table_name="contract_provision",
    )
    op.drop_table("contract_provision")

    op.drop_index(
        op.f("ix_contract_modifier_external_id"),
        table_name="contract_modifier",
    )
    op.drop_index(
        op.f("ix_contract_modifier_contract_id"),
        table_name="contract_modifier",
    )
    op.drop_table("contract_modifier")

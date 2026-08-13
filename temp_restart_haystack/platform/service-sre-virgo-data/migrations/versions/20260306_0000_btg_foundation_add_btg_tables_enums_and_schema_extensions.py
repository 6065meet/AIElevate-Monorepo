"""BTG Foundation: add btg_request, btg_audit_log tables, new ENUMs, and schema extensions

Revision ID: btg_foundation
Revises: add_product_type
Create Date: 2026-03-06

"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = "btg_foundation"
down_revision = "add_product_type"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Create BTG tables, ENUMs, SEQUENCE, and extend existing tables."""
    # 1. Create new PostgreSQL ENUM types for BTG requests
    op.execute(
        "CREATE TYPE btg_request_status AS ENUM ("
        "'PENDING', 'APPROVED', 'ACTIVE', 'DECLINED', 'EXPIRED', 'FAILED', 'CLOSED', 'AUTO_EXPIRED'"
        ")"
    )
    op.execute(
        "CREATE TYPE btg_priority AS ENUM ("
        "'Low', 'Medium', 'High', 'Critical'"
        ")"
    )

    # 2. Extend existing role_name ENUM with BTG Requester value.
    # ALTER TYPE ... ADD VALUE cannot run inside a transaction in PostgreSQL.
    # Use op.get_bind().execute() with COMMIT to handle this.
    conn = op.get_bind()
    conn.execute(sa.text("COMMIT"))
    conn.execute(
        sa.text("ALTER TYPE role_name ADD VALUE IF NOT EXISTS 'BTG Requester'")
    )
    conn.execute(sa.text("BEGIN"))

    # 3. Add slack_user_id column to user table
    op.add_column(
        "user",
        sa.Column("slack_user_id", sa.String(255), nullable=True),
    )

    # 4. Add is_manager column to team_has_user table (with server_default false)
    op.add_column(
        "team_has_user",
        sa.Column(
            "is_manager",
            sa.Boolean,
            nullable=False,
            server_default=sa.text("false"),
        ),
    )

    # 5. Create SEQUENCE for BTG short_id generation
    op.execute("CREATE SEQUENCE btg_short_id_seq START 1 INCREMENT 1")

    # 6. Create btg_request table (singular, matching SQLAlchemy __tablename__ convention)
    op.create_table(
        "btg_request",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "short_id",
            sa.String(20),
            nullable=False,
            unique=True,
            server_default=sa.text(
                "'BTG-' || LPAD(nextval('btg_short_id_seq')::text, 4, '0')"
            ),
        ),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("requester_user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "status",
            postgresql.ENUM(
                "PENDING",
                "APPROVED",
                "ACTIVE",
                "DECLINED",
                "EXPIRED",
                "FAILED",
                "CLOSED",
                "AUTO_EXPIRED",
                name="btg_request_status",
                create_type=False,
            ),
            nullable=False,
        ),
        sa.Column(
            "priority",
            postgresql.ENUM(
                "Low",
                "Medium",
                "High",
                "Critical",
                name="btg_priority",
                create_type=False,
            ),
            nullable=False,
        ),
        sa.Column("reason", sa.Text, nullable=False),
        sa.Column("duration_minutes", sa.Integer, nullable=False),
        sa.Column(
            "kubectl_commands",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column(
            "kubernetes_pods",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column("approved_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["tenant_id"], ["tenant.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["requester_user_id"], ["user.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["approved_by_user_id"], ["user.id"], ondelete="SET NULL"
        ),
    )

    # 7. Create indexes on btg_request
    op.create_index("ix_btg_request_tenant_id", "btg_request", ["tenant_id"])
    op.create_index(
        "ix_btg_request_requester_user_id", "btg_request", ["requester_user_id"]
    )
    op.create_index("ix_btg_request_status", "btg_request", ["status"])
    op.create_index("ix_btg_request_short_id", "btg_request", ["short_id"])

    # 8. Create btg_audit_log table
    op.create_table(
        "btg_audit_log",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("btg_request_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("actor_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("from_state", sa.String(255), nullable=True),
        sa.Column("to_state", sa.String(255), nullable=False),
        sa.Column("event_type", sa.String(255), nullable=False),
        sa.Column("context", postgresql.JSONB, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["btg_request_id"], ["btg_request.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["actor_user_id"], ["user.id"], ondelete="SET NULL"
        ),
    )

    # 9. Create indexes on btg_audit_log
    op.create_index(
        "ix_btg_audit_log_request_id", "btg_audit_log", ["btg_request_id"]
    )
    op.create_index(
        "ix_btg_audit_log_event_type", "btg_audit_log", ["event_type"]
    )


def downgrade() -> None:
    """Remove BTG tables, SEQUENCE, and revert schema extensions."""
    # Drop btg_audit_log table and its indexes
    op.drop_index("ix_btg_audit_log_event_type", table_name="btg_audit_log")
    op.drop_index("ix_btg_audit_log_request_id", table_name="btg_audit_log")
    op.drop_table("btg_audit_log")

    # Drop btg_request table and its indexes
    op.drop_index("ix_btg_request_short_id", table_name="btg_request")
    op.drop_index("ix_btg_request_status", table_name="btg_request")
    op.drop_index("ix_btg_request_requester_user_id", table_name="btg_request")
    op.drop_index("ix_btg_request_tenant_id", table_name="btg_request")
    op.drop_table("btg_request")

    # Drop SEQUENCE
    op.execute("DROP SEQUENCE IF EXISTS btg_short_id_seq")

    # Remove is_manager from team_has_user
    op.drop_column("team_has_user", "is_manager")

    # Remove slack_user_id from user
    op.drop_column("user", "slack_user_id")

    # Drop new ENUM types
    op.execute("DROP TYPE IF EXISTS btg_priority")
    op.execute("DROP TYPE IF EXISTS btg_request_status")

    # Note: ALTER TYPE ... DROP VALUE is not supported in PostgreSQL.
    # The 'BTG Requester' value added to role_name cannot be removed via downgrade.
    # It will remain in the database schema.

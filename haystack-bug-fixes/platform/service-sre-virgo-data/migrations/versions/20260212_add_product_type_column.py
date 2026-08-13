"""Add type column to tenant_product table

Revision ID: add_product_type
Revises: 9111c673dbc7
Create Date: 2026-02-12

"""
import uuid
from datetime import datetime, timezone

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = "add_product_type"
down_revision = "9111c673dbc7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Add product_type enum and type column to tenant_product."""
    now = datetime.now(timezone.utc)

    # 1. Create the product_type PostgreSQL ENUM
    op.execute("CREATE TYPE product_type AS ENUM ('Regular', 'Lab')")

    # 2. Add the type column as nullable first
    op.add_column(
        "tenant_product",
        sa.Column(
            "type",
            postgresql.ENUM("Regular", "Lab", name="product_type", create_type=False),
            nullable=True,
        ),
    )

    # 3. Set existing records to 'Regular' as default
    op.execute("UPDATE tenant_product SET type = 'Regular'")

    # 4. Make the column NOT NULL
    op.alter_column("tenant_product", "type", nullable=False)

    # 5. Add unique constraint on (name, type) combination
    # Note: the old tenant_product_name_key constraint was already dropped
    # in migration 9111c673dbc7
    op.create_unique_constraint(
        "uq_tenant_product_name_type", "tenant_product", ["name", "type"]
    )

    # 7. Seed Lab variants for each existing product
    op.execute(
        f"""
        INSERT INTO tenant_product (id, name, type, description, created_at, updated_at)
        VALUES
            ('{uuid.uuid4()}', 'Revenue Recovery', 'Lab',
             'Sandbox environment for Revenue Recovery development and testing',
             '{now.isoformat()}', '{now.isoformat()}'),
            ('{uuid.uuid4()}', 'Agent Builder', 'Lab',
             'Sandbox environment for Agent Builder experimentation',
             '{now.isoformat()}', '{now.isoformat()}')
        """
    )


def downgrade() -> None:
    """Remove type column and product_type enum."""
    # Delete Lab records
    op.execute("DELETE FROM tenant_product WHERE type = 'Lab'")

    # Drop the composite unique constraint
    op.drop_constraint("uq_tenant_product_name_type", "tenant_product", type_="unique")

    # Drop the type column
    op.drop_column("tenant_product", "type")

    # Drop the enum type
    op.execute("DROP TYPE IF EXISTS product_type")

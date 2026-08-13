"""Seed default data - roles, regions, products

Revision ID: 002_seed_data
Revises: 001_initial
Create Date: 2025-10-27 14:05:00.000000

"""
import uuid
from datetime import datetime, timezone

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql
from sqlalchemy.sql import column, table

# revision identifiers, used by Alembic.
revision = "002_seed_data"
down_revision = "001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Insert default seed data."""
    now = datetime.now(timezone.utc)

    # Define table structures for bulk insert
    role = table(
        "role",
        column("id", postgresql.UUID),
        column("name", sa.String),
        column("description", sa.Text),
        column("created_at", sa.DateTime),
        column("updated_at", sa.DateTime),
    )

    tenant_product = table(
        "tenant_product",
        column("id", postgresql.UUID),
        column("name", sa.String),
        column("description", sa.Text),
        column("created_at", sa.DateTime),
        column("updated_at", sa.DateTime),
    )

    # Insert default roles
    op.bulk_insert(
        role,
        [
            {
                "id": uuid.uuid4(),
                "name": "Administrator",
                "description": "Full system access with all permissions including user management, configuration, and data access",
                "created_at": now,
                "updated_at": now,
            },
            {
                "id": uuid.uuid4(),
                "name": "Collaborator",
                "description": "Read and write access to data with limited administrative permissions",
                "created_at": now,
                "updated_at": now,
            },
            {
                "id": uuid.uuid4(),
                "name": "Viewer",
                "description": "Read-only access to data and reports without modification permissions",
                "created_at": now,
                "updated_at": now,
            },
        ],
    )

    # Note: tenant_hosting_region is a 1:1 relationship table with tenant
    # It gets populated when tenants are created, not as reference data

    # Insert default products
    op.bulk_insert(
        tenant_product,
        [
            {
                "id": uuid.uuid4(),
                "name": "Revenue Recovery",
                "description": "Automated revenue recovery solution for healthcare providers to identify and recover underpaid or denied claims",
                "created_at": now,
                "updated_at": now,
            },
            {
                "id": uuid.uuid4(),
                "name": "Agent Builder",
                "description": "AI-powered agent builder platform for creating custom automation workflows and intelligent assistants",
                "created_at": now,
                "updated_at": now,
            },
        ],
    )


def downgrade() -> None:
    """Remove seed data."""
    # Delete in reverse dependency order
    op.execute("DELETE FROM tenant_product")
    op.execute("DELETE FROM role")

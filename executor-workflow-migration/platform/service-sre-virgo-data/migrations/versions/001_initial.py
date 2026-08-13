"""Initial schema - Create all Virgo tables

Revision ID: 001_initial
Revises: 
Create Date: 2025-10-27 14:00:00.000000

"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = "001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Create all initial tables."""
    # Create ENUM types
    op.execute("CREATE TYPE user_status AS ENUM ('Active', 'Inactive')")
    op.execute("CREATE TYPE role_name AS ENUM ('Administrator', 'Collaborator', 'Viewer')")
    op.execute("CREATE TYPE product_name AS ENUM ('Revenue Recovery', 'Agent Builder')")
    op.execute("CREATE TYPE tenant_type AS ENUM ('Customer', 'Partner', 'Internal')")
    op.execute("CREATE TYPE tenant_status AS ENUM ('Active', 'Inactive', 'Expired')")
    op.execute("CREATE TYPE tenant_environment AS ENUM ('Production', 'Development', 'Testing', 'Staging')")
    op.execute("CREATE TYPE elasticsearch_tier AS ENUM ('Standard', 'Premium', 'Enterprise')")
    op.execute("CREATE TYPE tenstorrent_config AS ENUM ('Enabled', 'Disabled')")
    op.execute("CREATE TYPE license_status AS ENUM ('Pending', 'Active', 'Expired', 'Cancelled')")

    # user table
    op.create_table(
        "user",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("status", postgresql.ENUM("Active", "Inactive", name="user_status", create_type=False), nullable=False),
        sa.Column("last_sign_in_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_user_email", "user", ["email"])

    # role table
    op.create_table(
        "role",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", postgresql.ENUM("Administrator", "Collaborator", "Viewer", name="role_name", create_type=False), nullable=False, unique=True),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    # team table
    op.create_table(
        "team",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False, unique=True),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    # team_has_role junction table
    op.create_table(
        "team_has_role",
        sa.Column("team_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("role_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("team_id", "role_id"),
        sa.ForeignKeyConstraint(["team_id"], ["team.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["role_id"], ["role.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_team_role_team_id", "team_has_role", ["team_id"])
    op.create_index("ix_team_role_role_id", "team_has_role", ["role_id"])

    # team_has_user junction table
    op.create_table(
        "team_has_user",
        sa.Column("team_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("team_id", "user_id"),
        sa.ForeignKeyConstraint(["team_id"], ["team.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_team_user_team_id", "team_has_user", ["team_id"])
    op.create_index("ix_team_user_user_id", "team_has_user", ["user_id"])

    # customer_enterprise table
    op.create_table(
        "customer_enterprise",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("crm_external_ref", sa.String(255), nullable=True, unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_customer_enterprise_crm_ref", "customer_enterprise", ["crm_external_ref"])

    # customer_contact table
    op.create_table(
        "customer_contact",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("customer_enterprise_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("first_name", sa.String(100), nullable=False),
        sa.Column("middle_name", sa.String(100), nullable=True),
        sa.Column("last_name", sa.String(100), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["customer_enterprise_id"], ["customer_enterprise.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_customer_contact_enterprise", "customer_contact", ["customer_enterprise_id"])
    op.create_index("ix_customer_contact_email", "customer_contact", ["email"])

    # tenant_product table (moved before tenant for dependency order)
    op.create_table(
        "tenant_product",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", postgresql.ENUM("Revenue Recovery", "Agent Builder", name="product_name", create_type=False), nullable=False, unique=True),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    # tenant table
    op.create_table(
        "tenant",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("platform_id", sa.String(100), nullable=False, unique=True),
        sa.Column("customer_identifier", sa.String(100), nullable=False),
        sa.Column("environment", postgresql.ENUM("Production", "Development", "Testing", "Staging", name="tenant_environment", create_type=False), nullable=False),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("tenant_type", postgresql.ENUM("Customer", "Partner", "Internal", name="tenant_type", create_type=False), nullable=False),
        sa.Column("status", postgresql.ENUM("Active", "Inactive", "Expired", name="tenant_status", create_type=False), nullable=False),
        sa.Column("expiration_date", sa.Date, nullable=True),
        sa.Column("salesforce_opportunity", sa.String(255), nullable=True),
        sa.Column("enterprise_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("virgo_user_owner_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("customer_contact_tenant_admin_contact_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["enterprise_id"], ["customer_enterprise.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["virgo_user_owner_user_id"], ["user.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["customer_contact_tenant_admin_contact_id"], ["customer_contact.id"], ondelete="SET NULL"),
    )
    op.create_index("ix_tenant_platform_id", "tenant", ["platform_id"])
    op.create_index("ix_tenant_enterprise", "tenant", ["enterprise_id"])

    # architecture table (1:1 with tenant)
    op.create_table(
        "architecture",
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("architecture_name", sa.String(255), nullable=False),
        sa.Column("elasticsearch", postgresql.ENUM("Standard", "Premium", "Enterprise", name="elasticsearch_tier", create_type=False), nullable=False),
        sa.Column("tenstorrent", postgresql.ENUM("Enabled", "Disabled", name="tenstorrent_config", create_type=False), nullable=False),
        sa.Column("relay", sa.Boolean, nullable=False, default=False),
        sa.Column("lab", sa.Boolean, nullable=False, default=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenant.id"], ondelete="CASCADE"),
    )

    # tenant_hosting_region table (1:1 with tenant)
    op.create_table(
        "tenant_hosting_region",
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("region_name", sa.String(255), nullable=False),
        sa.Column("region_programmatic_name", sa.String(100), nullable=False),
        sa.Column("region_location", sa.String(255), nullable=False),
        sa.Column("region_geography", sa.String(255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenant.id"], ondelete="CASCADE"),
    )

    # tenant_sku table (1:1 with tenant)
    op.create_table(
        "tenant_sku",
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("sku_name", sa.String(255), nullable=False),
        sa.Column("aks_sizing", sa.String(255), nullable=False),
        sa.Column("vm_sizing", sa.String(255), nullable=False),
        sa.Column("storage_sizing", sa.String(255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenant.id"], ondelete="CASCADE"),
    )

    # tenant_deployment_wave table (1:1 with tenant)
    op.create_table(
        "tenant_deployment_wave",
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("wave_name", sa.String(255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenant.id"], ondelete="CASCADE"),
    )

    # networking_rule table (many-to-one with tenant)
    op.create_table(
        "networking_rule",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("rule_name", sa.String(255), nullable=False),
        sa.Column("rule_priority", sa.Integer, nullable=False),
        sa.Column("rule_protocol", sa.String(50), nullable=False),
        sa.Column("rule_port", sa.Integer, nullable=False),
        sa.Column("rule_source_ip_list", postgresql.ARRAY(sa.Text), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenant.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_networking_rule_tenant", "networking_rule", ["tenant_id"])

    # tenant_product_license table
    op.create_table(
        "tenant_product_license",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("product_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("license_volume", sa.Integer, nullable=False),
        sa.Column("start_date", sa.Date, nullable=False),
        sa.Column("end_date", sa.Date, nullable=True),
        sa.Column("status", postgresql.ENUM("Pending", "Active", "Expired", "Cancelled", name="license_status", create_type=False), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenant.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["product_id"], ["tenant_product.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_license_tenant", "tenant_product_license", ["tenant_id"])
    op.create_index("ix_license_product", "tenant_product_license", ["product_id"])

    # tenant_has_team_assignment junction table
    op.create_table(
        "tenant_has_team_assignment",
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("team_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("tenant_id", "team_id"),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenant.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["team_id"], ["team.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_tenant_team_tenant", "tenant_has_team_assignment", ["tenant_id"])
    op.create_index("ix_tenant_team_team", "tenant_has_team_assignment", ["team_id"])


def downgrade() -> None:
    """Drop all tables."""
    op.drop_table("tenant_has_team_assignment")
    op.drop_table("tenant_product_license")
    op.drop_table("networking_rule")
    op.drop_table("tenant_deployment_wave")
    op.drop_table("tenant_sku")
    op.drop_table("tenant_hosting_region")
    op.drop_table("architecture")
    op.drop_table("tenant")
    op.drop_table("tenant_product")
    op.drop_table("customer_contact")
    op.drop_table("customer_enterprise")
    op.drop_table("team_has_user")
    op.drop_table("team_has_role")
    op.drop_table("team")
    op.drop_table("role")
    op.drop_table("user")
    
    # Drop ENUM types
    op.execute("DROP TYPE IF EXISTS license_status")
    op.execute("DROP TYPE IF EXISTS tenstorrent_config")
    op.execute("DROP TYPE IF EXISTS elasticsearch_tier")
    op.execute("DROP TYPE IF EXISTS tenant_environment")
    op.execute("DROP TYPE IF EXISTS tenant_status")
    op.execute("DROP TYPE IF EXISTS tenant_type")
    op.execute("DROP TYPE IF EXISTS product_name")
    op.execute("DROP TYPE IF EXISTS role_name")
    op.execute("DROP TYPE IF EXISTS user_status")

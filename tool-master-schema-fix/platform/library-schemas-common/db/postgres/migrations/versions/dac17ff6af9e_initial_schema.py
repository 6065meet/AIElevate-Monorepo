"""initial_schema.

Revision ID: dac17ff6af9e
Revises:
Create Date: 2026-06-03

This is the initial schema migration for service-ai-relational-data.
It creates all tables owned by this service from scratch using the
SQLAlchemy metadata, making it idempotent against an existing database
(tables are only created if they do not already exist).

Alembic owns all future schema changes — no raw SQL files in
library-schemas-common should be used after this point.
"""

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "dac17ff6af9e"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create all service-owned tables if they do not already exist.

    Uses checkfirst=True so this migration is safe to run against
    both a fresh database and an existing one (idempotent).
    """
    import app.models.domain.claims  # noqa: F401
    import app.models.domain.platform  # noqa: F401
    from app.core.database import Base

    bind = op.get_bind()
    Base.metadata.create_all(bind=bind, checkfirst=True)


def downgrade() -> None:
    """Drop all service-owned tables in reverse dependency order."""
    import app.models.domain.claims  # noqa: F401
    import app.models.domain.platform  # noqa: F401
    from app.core.database import Base

    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind, checkfirst=True)

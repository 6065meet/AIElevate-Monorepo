"""Alembic environment configuration."""

import asyncio
import sys
from logging.config import fileConfig
from pathlib import Path

from alembic import context
from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import async_engine_from_config
from alembic.autogenerate import comparators
from sqlalchemy.dialects import postgresql

# Add parent directory to path for imports
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import settings
from sqlalchemy_generated_models.base import Base  # Import Base from generated models
from app.models.models import *  # noqa: F401, F403 - Import all models to register them

# Alembic Config object
config = context.config

# Interpret the config file for Python logging
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Set target metadata for autogenerate support
target_metadata = Base.metadata

# Override sqlalchemy.url from settings
config.set_main_option("sqlalchemy.url", settings.sync_database_url)


def compare_enums(autogen_context, upgrade_ops, schemas):
    """Compare PostgreSQL ENUM types between model and database."""
    from alembic.operations import ops
    from sqlalchemy import inspect
    
    inspector = inspect(autogen_context.connection)
    
    # Get all enum types from the database
    db_enums = {}
    for enum_type in inspector.get_enums():
        db_enums[enum_type['name']] = set(enum_type['labels'])
    
    # Get all enum types from the models
    for table in target_metadata.tables.values():
        for column in table.columns:
            if isinstance(column.type, postgresql.ENUM):
                enum_name = column.type.name
                model_values = set(column.type.enums)
                
                if enum_name in db_enums:
                    db_values = db_enums[enum_name]
                    
                    # Check for new values
                    new_values = model_values - db_values
                    if new_values:
                        # Define the reversible op class once before the loop
                        class ReversibleExecuteSQLOp(ops.ExecuteSQLOp):
                            def reverse(self):
                                # PostgreSQL doesn't support removing enum values, 
                                # so downgrade is a no-op
                                return ops.ExecuteSQLOp("SELECT 1")
                        for new_value in sorted(new_values):
                            upgrade_ops.ops.append(
                                ReversibleExecuteSQLOp(
                                    f"ALTER TYPE {enum_name} ADD VALUE IF NOT EXISTS '{new_value}'"
                                )
                            )


# Register the enum comparator
comparators.dispatch_for("schema")(compare_enums)


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode.

    This configures the context with just a URL
    and not an Engine, though an Engine is acceptable
    here as well. By skipping the Engine creation
    we don't even need a DBAPI to be available.

    Calls to context.execute() here emit the given string to the
    script output.
    """
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
        compare_server_default=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection: Connection) -> None:
    """Run migrations with the given connection."""
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        compare_type=True,
        compare_server_default=True,
    )

    with context.begin_transaction():
        context.run_migrations()


async def run_async_migrations() -> None:
    """Run migrations in 'online' mode with async engine."""
    configuration = config.get_section(config.config_ini_section, {})
    configuration["sqlalchemy.url"] = settings.sync_database_url

    connectable = async_engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)

    await connectable.dispose()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode.
    
    Uses sync engine for migration generation (autogenerate)
    and async engine for migration execution.
    """
    # Use synchronous engine for all migrations
    # This is required for autogenerate to work properly
    from sqlalchemy import engine_from_config
    
    configuration = config.get_section(config.config_ini_section, {})
    configuration["sqlalchemy.url"] = settings.sync_database_url
    
    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    
    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )
        
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()

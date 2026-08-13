"""Alembic environment configuration for service-ai-relational-data.

The database URL is resolved at runtime from Azure Key Vault via the
PostgresConnectionManager / AKV client — never hardcoded here.

To run migrations locally:
    export AKV_VAULT_NAME=ailevate-dev-coegja
    poetry run alembic upgrade head

To autogenerate a new revision from model changes:
    export AKV_VAULT_NAME=ailevate-dev-coegja
    poetry run alembic revision --autogenerate -m "describe_your_change"
"""

import logging
import os
import sys
from logging.config import fileConfig

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import sqlalchemy as sa
from alembic import context
from sqlalchemy import pool

import app.models.models  # noqa: F401
from app.core.database import Base

logger = logging.getLogger("alembic.env")

config = context.config

partition_tables = set()

def include_object(object, name, type_, reflected, compare_to):
    """Ignore legacy migrations table and dynamic partition tables."""
    if type_ == "table":
        if name == "schema_migrations":
            return False
        if name in partition_tables:
            return False
    return True


if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def _get_sync_url_object():
    """Resolve database URL from Azure Key Vault at runtime.

    Fetches credentials from AKV using the configured AKV_MODE
    (remote/local/stub) and returns a synchronous psycopg2 SQLAlchemy URL.
    Alembic requires a synchronous engine for running migrations.

    The AKV_VAULT_NAME env var must be set when running `alembic` from the CLI.
    In deployed environments it is provided via container environment variables.

    Returns:
        A SQLAlchemy URL object with sslmode=require for Azure PostgreSQL.

    Raises:
        ValueError: If AKV_VAULT_NAME is missing or any required secret is absent.

    """
    from sqlalchemy.engine.url import URL

    from app.core.config import settings
    from app.core.container import get_container

    if settings.AKV_MODE == "remote" and not settings.AKV_VAULT_NAME:
        raise ValueError(
            "AKV_VAULT_NAME is not set. "
            "Run: export AKV_VAULT_NAME=ailevate-dev-coegja"
        )

    container = get_container()
    akv = container.akv_service()

    def fetch(name: str) -> str:
        secret = akv.get_secret(name)
        if secret and secret.value:
            return secret.value
        raise ValueError(
            f"Secret '{name}' not found in AKV. "
            "Ensure it exists in Key Vault or AKV_STUB_INITIAL_VALUES."
        )

    host = fetch("postgres-host")
    port = fetch("postgres-port")
    user = fetch("postgres-user")
    password = fetch("postgres-password")
    database = settings.POSTGRES_DATABASE

    query_params = {}
    if settings.AKV_MODE == "remote":
        query_params["sslmode"] = "require"

    return URL.create(
        "postgresql+psycopg2",
        username=user,
        password=password,
        host=host,
        port=int(port),
        database=database,
        query=query_params,
    )


def _get_sync_database_url() -> str:
    """Return the database URL as a string (for offline mode)."""
    return str(_get_sync_url_object())


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode (generates SQL script, no live DB)."""
    url = _get_sync_database_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
        compare_server_default=True,
        include_object=include_object,
    )
    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection) -> None:
    """Execute migrations against a live connection."""
    global partition_tables
    try:
        result = connection.execute(
            sa.text("SELECT relname FROM pg_class WHERE relispartition = true")
        )
        partition_tables = {row[0] for row in result}
        if connection.in_transaction():
            connection.commit()
    except Exception as e:
        logger.warning(f"Could not fetch partition tables: {e}")

    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        compare_type=True,
        compare_server_default=True,
        include_object=include_object,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode against a live database."""
    from sqlalchemy import create_engine

    connectable = config.attributes.get("connection", None)

    if connectable is None:  
        url = _get_sync_url_object()
        connectable = create_engine(url, poolclass=pool.NullPool)
        with connectable.connect() as connection:
            do_run_migrations(connection)
        connectable.dispose()
    else:
    
        do_run_migrations(connectable)


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()

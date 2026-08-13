"""Unified async database helper using SQLAlchemy Core."""

import asyncio
import base64
import datetime
import decimal
from typing import Any
from urllib.parse import quote_plus

import pyodbc
from library_ai_logging.logging_config import (
    setup_logging,
)
from sqlalchemy import MetaData, Table, insert, select
from sqlalchemy.exc import DBAPIError, OperationalError
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine, create_async_engine

DIALECT_MAPPING = {
    "postgres": "postgresql+asyncpg",
    "mysql": "mysql+aiomysql",
    "sql": "mssql+aioodbc",  # default for SQL Server
    "mariadb": "mariadb+aiomysql",
    "mssql": "mssql+aioodbc",
    "sqlite": "sqlite+aiosqlite",
}


class SQLConnectionProvider:
    """Unified async DB helper using SQLAlchemy Core."""

    def __init__(self, config: dict):
        """Initialize the SQLConnectionProvider with configuration."""
        self.config = config
        self.logger = setup_logging()
        self.engine: AsyncEngine | None = None
        self.connection: AsyncConnection | None = None
        self.metadata = MetaData()

    async def __aenter__(self):
        """Create engine and establish connection."""
        db_type = self.config["type"]
        dialect = DIALECT_MAPPING.get(db_type)

        if not dialect:
            raise ValueError(f"Unsupported DB type: {db_type}")

        dsn = self._build_dsn(dialect)

        safe_dsn = self._get_safe_dsn(dialect)
        self.logger.info(f"Creating database engine with DSN: {safe_dsn}")

        retry_attempts = max(1, int(self.config.get("connection_retry_attempts", 3)))
        retry_delay_seconds = float(
            self.config.get("connection_retry_delay_seconds", 1)
        )

        last_error: Exception | None = None
        for attempt in range(1, retry_attempts + 1):
            try:
                self.engine = create_async_engine(
                    dsn,
                    echo=False,
                    pool_pre_ping=True,
                    pool_recycle=300,
                    connect_args={"timeout": 30} if "mssql" in dialect else {},
                )
                self.connection = await self.engine.connect()
                self.logger.info("Database connection established successfully")
                return self
            except (OperationalError, DBAPIError, pyodbc.Error) as e:
                last_error = e
                if self.engine:
                    await self.engine.dispose()
                    self.engine = None

                if attempt == retry_attempts:
                    self.logger.error(f"Database connection failed: {str(e)}")
                    raise ConnectionError(
                        f"Failed to connect to database: {str(e)}"
                    ) from e

                self.logger.warning(
                    "Database connection attempt %s/%s failed, retrying in %ss: %s",
                    attempt,
                    retry_attempts,
                    retry_delay_seconds,
                    str(e),
                )
                await asyncio.sleep(retry_delay_seconds)
            except Exception as e:
                error_msg = "Unexpected error establishing database connection"
                self.logger.error(f"{error_msg}: {str(e)}")
                raise

        raise ConnectionError(f"Failed to connect to database: {str(last_error)}")

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Close the database connection."""
        if self.connection:
            await self.connection.close()
            self.logger.info("Database connection closed")
        if self.engine:
            await self.engine.dispose()

    def _get_safe_dsn(self, dialect: str) -> str:
        """Return DSN without password for logging."""
        host = self.config["host"]
        port = self.config["port"]
        user = self.config["user"]
        db = self.config["database"]

        if "mssql" in dialect:
            return (
                f"{dialect}://{user}:***@{host}:{port}/{db}"
                f"?driver=ODBC+Driver+18+for+SQL+Server"
                f"&TrustServerCertificate=yes"
                f"&Encrypt=yes"
                f"&Connection+Timeout=30"
                f"&Login+Timeout=15"
            )
        return f"{dialect}://{user}:***@{host}:{port}/{db}"

    def _build_dsn(self, dialect: str) -> str:
        """Build the DSN string from config."""
        host = self.config["host"]
        port = self.config["port"]
        user = self.config["user"]
        password = self.config["password"]
        db = self.config["database"]

        if "mssql" in dialect:
            # URL encode password to handle special characters
            encoded_password = quote_plus(password)

            return (
                f"{dialect}://{user}:{encoded_password}@{host}:{port}/{db}"
                f"?driver=ODBC+Driver+18+for+SQL+Server"
                f"&TrustServerCertificate=yes"
                f"&Encrypt=yes"
                f"&Connection+Timeout=30"
                f"&Login+Timeout=15"
                f"&MultiSubnetFailover=yes"
            )

        return f"{dialect}://{user}:{password}@{host}:{port}/{db}"

    def _safe_serialize(self, value: Any) -> Any:
        """Ensure a value is safe for JSON serialization."""
        if isinstance(value, bytes):
            return base64.b64encode(value).decode("utf-8")
        elif isinstance(value, (datetime.datetime, datetime.date, datetime.time)):
            return value.isoformat()
        elif isinstance(value, decimal.Decimal):
            return float(value)
        elif isinstance(value, (int, float, str, bool)) or value is None:
            return value
        else:
            return str(value)  # fallback for UUIDs, Enums, etc.

    async def query(
        self,
        from_table: str,
        select_fields: list[str],
        where: dict | None = None,
        limit: int | None = None,
    ) -> Any:
        """Perform a SQL query and return results as list of JSON-safe dicts."""
        self.logger.info(
            f"Querying table '{from_table}' with fields: {select_fields},"
            f" where: {where}, limit: {limit}"
        )

        try:
            table = await self._load_table(from_table)

            columns = (
                [table]
                if select_fields == ["*"] or "*" in select_fields
                else [table.c[col] for col in select_fields]
            )
            stmt = select(*columns)

            if where:
                stmt = stmt.where(self._build_where_clause(table, where))

            if limit:
                stmt = stmt.limit(limit)

            self.logger.info(f"Executing query: {stmt}")
            result = await self.connection.execute(stmt)
            rows = result.mappings().all()
            self.logger.info(f"Query returned {len(rows)} rows")

            return self._serialize_rows(rows)
        except Exception as e:
            self.logger.error(f"Query execution failed: {str(e)}")
            raise

    async def insert(
        self,
        into_table: str,
        values: dict | list[dict],
        returning: list[str] | None = None,
    ) -> Any:
        """Insert row(s) into a table."""
        values_desc = values if isinstance(values, dict) else f"{len(values)} rows"
        self.logger.info(
            f"Inserting into '{into_table}' values: {values_desc}"
            f", returning: {returning}"
        )

        try:
            # Start the transaction *before* reflection to avoid autobegin conflicts
            async with self.connection.begin():
                table = await self._load_table(into_table)

                stmt = insert(table).values(values)

                if returning:
                    if returning == ["*"] or "*" in returning:
                        stmt = stmt.returning(table)
                    else:
                        stmt = stmt.returning(*[table.c[col] for col in returning])

                self.logger.info(f"Executing insert: {stmt}")
                result = await self.connection.execute(stmt)

            if returning:
                rows = result.mappings().all()
                self.logger.info(f"Insert RETURNING rows: {rows}")
                return self._serialize_rows(rows)

            return {"rowcount": getattr(result, "rowcount", 0)}
        except Exception as e:
            self.logger.error(f"Insert execution failed: {str(e)}")
            raise

    async def _load_table(self, full_name: str) -> Table:
        """Load a SQLAlchemy Table, supporting optional schema qualification."""

        def loader(conn):
            if "." in full_name:
                schema, table_name = full_name.split(".", 1)
                return Table(
                    table_name, self.metadata, schema=schema, autoload_with=conn
                )
            return Table(full_name, self.metadata, autoload_with=conn)

        return await self.connection.run_sync(loader)

    def _serialize_rows(self, rows: list[dict]) -> list[dict]:
        """Serialize a list of Mapping rows into JSON-safe dicts."""
        return [{k: self._safe_serialize(v) for k, v in row.items()} for row in rows]

    def _build_where_clause(self, table, where: dict):
        """Convert where clause dict into SQLAlchemy binary expression."""
        column = table.c[where["field"]]
        condition = where["condition"]
        value = where["value"]

        ops = {
            "equals": column == value,
            "not_equals": column != value,
            "lt": column < value,
            "lte": column <= value,
            "gt": column > value,
            "gte": column >= value,
            "like": column.like(value),
        }

        return ops.get(condition, column == value)

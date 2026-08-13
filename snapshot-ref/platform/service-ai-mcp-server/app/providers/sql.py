"""Unified async database helper using SQLAlchemy Core."""

import base64
import datetime
import decimal
from collections.abc import Iterable
from typing import Any

from sqlalchemy import MetaData, Table, and_, or_, select
from sqlalchemy import delete as sa_delete
from sqlalchemy import insert as sa_insert
from sqlalchemy import update as sa_update
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine, create_async_engine
from sqlalchemy.sql.elements import BinaryExpression

from app.providers.base import BaseConnectionProvider

DIALECT_MAPPING = {
    "postgres": "postgresql+asyncpg",
    "mysql": "mysql+aiomysql",
    "sql": "mssql+aioodbc",  # default for SQL Server
    "mariadb": "mariadb+aiomysql",
    "mssql": "mssql+aioodbc",
    "sqlite": "sqlite+aiosqlite",
}


class SQLConnectionProvider(BaseConnectionProvider):
    """Unified async DB helper using SQLAlchemy Core."""

    def __init__(self, config: dict):
        """Initialize the SQLConnectionProvider with configuration."""
        super().__init__(config)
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
        self.engine = create_async_engine(dsn, echo=False)
        self.connection = await self.engine.connect()
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        """Close the database connection."""
        if self.connection:
            await self.connection.close()
        if self.engine:
            await self.engine.dispose()

    # ------------------------------
    # Public read (SELECT)
    # ------------------------------
    async def query(
        self,
        from_table: str,
        select_fields: list[str],
        where: dict | list | None = None,
        limit: int | None = None,
        **kwargs,
    ) -> Any:
        """Perform a SQL query and return results as list of JSON-safe dicts."""
        self.logger.info(
            f"Querying table '{from_table}' with fields: {select_fields},"
            f" where: {where}, limit: {limit}, from_table: {from_table}"
        )

        table = await self._get_table(from_table)
        columns = self._resolve_columns(table, select_fields)
        stmt = select(*columns)

        if where:
            stmt = stmt.where(self._build_where_clause(table, where))

        if limit:
            stmt = stmt.limit(limit)

        self.logger.info(f"Executing query: {stmt}")
        result = await self.connection.execute(stmt)
        rows = result.mappings().all()
        self.logger.info(f"Raw DB result: {rows}")

        return self._serialize_rows(rows)

    # ------------------------------
    # Public write (INSERT / UPDATE / DELETE)
    # ------------------------------
    async def insert(
        self,
        into_table: str,
        values: dict | list[dict],
        returning: list[str] | None = None,
        use_transaction: bool = True,
    ) -> Any:
        """Insert one or many rows.

        Args:
            into_table: table name (optionally "schema.table")
            values: dict (single row) or list[dict] (bulk)
            returning: list of column names to RETURNING; ["*"] for all
            use_transaction: wrap in a transaction (recommended)

        Returns:
            If RETURNING used: list of JSON-safe rows
            Else: {"rowcount": int, "last_inserted_primary_key": list|None}

        """
        table = await self._get_table(into_table)
        stmt = sa_insert(table)

        # bulk vs single
        is_bulk = isinstance(values, list)
        exec_values = values if is_bulk else [values]

        if returning:
            stmt = stmt.returning(*self._resolve_returning(table, returning))

        async def _run():
            self.logger.info(
                f"Executing INSERT into {into_table}, values count={len(exec_values)}, returning={returning}"  # noqa: E501
            )
            result = await self.connection.execute(
                stmt, exec_values if len(exec_values) > 1 else exec_values[0]
            )
            if returning:
                rows = result.mappings().all()
                return self._serialize_rows(rows)
            else:
                # inserted_primary_key is available for single-row inserts on many dialects # noqa: E501
                last_pk = None
                try:
                    if not is_bulk:
                        last_pk = (
                            list(result.inserted_primary_key)
                            if result.inserted_primary_key is not None
                            else None
                        )
                except Exception:
                    last_pk = None
                return {
                    "rowcount": result.rowcount or 0,
                    "last_inserted_primary_key": last_pk,
                }

        if use_transaction:
            async with self.connection.begin():
                return await _run()
        return await _run()

    async def update(
        self,
        table_name: str,
        values: dict,
        where: dict | list | None,
        returning: list[str] | None = None,
        use_transaction: bool = True,
        allow_all: bool = False,
    ) -> Any:
        """Update rows matching WHERE.

        Args:
            table_name: table name (optionally "schema.table")
            values: dict of columns to set
            where: where-clause definition (dict or list; see _build_where_clause)
            returning: list of column names to RETURNING; ["*"] for all
            use_transaction: wrap in a transaction
            allow_all: require WHERE unless explicitly True (safety)

        Returns:
            If RETURNING used: list of JSON-safe rows
            Else: {"rowcount": int}

        """
        if where is None and not allow_all:
            raise ValueError(
                "Refusing to UPDATE without WHERE. Set allow_all=True to override."
            )
        table = await self._get_table(table_name)
        stmt = sa_update(table).values(**values)
        if where:
            stmt = stmt.where(self._build_where_clause(table, where))
        if returning:
            stmt = stmt.returning(*self._resolve_returning(table, returning))

        async def _run():
            self.logger.info(
                f"Executing UPDATE {table_name}, set={values}, where={where}, returning={returning}"  # noqa: E501
            )
            result = await self.connection.execute(stmt)
            if returning:
                rows = result.mappings().all()
                return self._serialize_rows(rows)
            return {"rowcount": result.rowcount or 0}

        if use_transaction:
            async with self.connection.begin():
                return await _run()
        return await _run()

    async def delete(
        self,
        from_table: str,
        where: dict | list | None,
        returning: list[str] | None = None,
        use_transaction: bool = True,
        allow_all: bool = False,
    ) -> Any:
        """Delete rows matching WHERE.

        Args:
            from_table: table name (optionally "schema.table")
            where: where-clause definition (dict or list; see _build_where_clause)
            returning: list of column names to RETURNING; ["*"] for all
            use_transaction: wrap in a transaction
            allow_all: require WHERE unless explicitly True (safety)

        Returns:
            If RETURNING used: list of JSON-safe rows
            Else: {"rowcount": int}

        """
        if where is None and not allow_all:
            raise ValueError(
                "Refusing to DELETE without WHERE. Set allow_all=True to override."
            )
        table = await self._get_table(from_table)
        stmt = sa_delete(table)
        if where:
            stmt = stmt.where(self._build_where_clause(table, where))
        if returning:
            stmt = stmt.returning(*self._resolve_returning(table, returning))

        async def _run():
            self.logger.info(
                f"Executing DELETE {from_table}, where={where}, returning={returning}"
            )
            result = await self.connection.execute(stmt)
            if returning:
                rows = result.mappings().all()
                return self._serialize_rows(rows)
            return {"rowcount": result.rowcount or 0}

        if use_transaction:
            async with self.connection.begin():
                return await _run()
        return await _run()

    # ------------------------------
    # Helpers
    # ------------------------------
    async def _get_table(self, table_ref: str) -> Table:
        """Reflect and return a SQLAlchemy Table object, optionally with schema name."""

        def _load(conn):
            if "." in table_ref:
                schema, table_name = table_ref.split(".", 1)
                return Table(
                    table_name, self.metadata, schema=schema, autoload_with=conn
                )
            return Table(table_ref, self.metadata, autoload_with=conn)

        return await self.connection.run_sync(_load)

    def _resolve_columns(self, table: Table, select_fields: list[str]) -> list:
        """Return table columns for SELECT/RETURNING given ['*'] or explicit names."""
        if not select_fields or "*" in select_fields:
            return [table]
        return [table.c[name] for name in select_fields]

    def _resolve_returning(self, table: Table, returning: list[str]) -> list:
        """Resolve RETURNING column objects from names or '*'."""
        return self._resolve_columns(table, returning)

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

    def _serialize_rows(self, rows: Iterable[dict]) -> list[dict]:
        """Serialize a sequence of MappingRow -> JSON safe dicts."""
        return [{k: self._safe_serialize(v) for k, v in row.items()} for row in rows]

    def _build_dsn(self, dialect: str) -> str:
        """Build the DSN string from config."""
        host = self.config["host"]
        port = self.config["port"]
        user = self.config["user"]
        password = self.config["password"]
        db = self.config["database"]

        if "mssql" in dialect:
            return (
                f"{dialect}://{user}:{password}@{host}:{port}/{db}"
                f"?driver=ODBC+Driver+18+for+SQL+Server"
                f"&TrustServerCertificate=yes"
            )

        return f"{dialect}://{user}:{password}@{host}:{port}/{db}"

    # ---------- WHERE builder ----------
    def _build_where_clause(self, table: Table, where: dict | list) -> BinaryExpression:
        """Convert a flexible where-clause into a SQLAlchemy expression.

        Supported forms:
          1) {"field": "age", "condition": "gte", "value": 21}
          2) [{"field": ...}, {"field": ...}]  -> AND of items
          3) {"and": [ ... ]} or {"or": [ ... ]}
          4) {"col1": 123, "col2": "x"}        -> shorthand equals AND
        Supported conditions:
          equals, not_equals, lt, lte, gt, gte, like, ilike,
          in, not_in, between, is_null, not_null
        """
        # Shorthand mapping: {"col": val, "col2": val2 }
        if (
            isinstance(where, dict)
            and "field" not in where
            and not any(k in where for k in ("and", "or"))
        ):
            clauses = [(table.c[k] == v) for k, v in where.items()]
            return and_(*clauses)

        # Logical groups
        if isinstance(where, dict) and "and" in where:
            return and_(*[self._build_where_clause(table, w) for w in where["and"]])
        if isinstance(where, dict) and "or" in where:
            return or_(*[self._build_where_clause(table, w) for w in where["or"]])

        # List defaults to AND
        if isinstance(where, list):
            return and_(*[self._build_where_clause(table, w) for w in where])

        # Single condition object
        column = table.c[where["field"]]
        value = where.get("value")

        cond = where.get("condition", "equals")
        if cond == "equals":
            return column == value
        elif cond == "not_equals":
            return column != value
        elif cond == "lt":
            return column < value
        elif cond == "lte":
            return column <= value
        elif cond == "gt":
            return column > value
        elif cond == "gte":
            return column >= value
        elif cond == "like":
            return column.like(value)
        elif cond == "ilike":
            return (
                column.ilike(value) if hasattr(column, "ilike") else column.like(value)
            )
        elif cond == "in":
            seq = value if isinstance(value, (list, tuple, set)) else [value]
            return column.in_(seq)
        elif cond == "not_in":
            seq = value if isinstance(value, (list, tuple, set)) else [value]
            return ~column.in_(seq)
        elif cond == "between":
            return (
                column.between(value[0], value[1])
                if isinstance(value, (list, tuple)) and len(value) == 2
                else column
            )
        elif cond == "is_null":
            return column.is_(None)
        elif cond == "not_null":
            return column.is_not(None)
        else:
            return column == value

"""Manager for safe internal read-only SQL execution using Connections Service."""

import re
from dataclasses import dataclass

import sqlglot
from fastapi import HTTPException
from httpx import HTTPStatusError
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
    ConnectionsServiceUnavailable,
)
from library_ai_logging.logging_config import setup_logging
from sqlglot import exp

from app.models.sql import SQLRunRequest, SQLRunResponse
from app.services.sql_service import SQLAConnectionInfo, SQLRunnerService

logger = setup_logging()


class SQLValidationError(RuntimeError):
    """Raised when SQL is rejected by policy."""


@dataclass(frozen=True)
class SQLPolicy:
    """SQL validation and execution policy settings."""

    max_sql_chars: int = 100_000
    max_limit: int = 50_000
    require_limit: bool = True

    # Disallowed AST nodes (read-only enforcement)
    disallowed_nodes: tuple[type[exp.Expression], ...] = (
        exp.Insert,
        exp.Update,
        exp.Delete,
        exp.Merge,
        exp.Create,
        exp.Alter,
        exp.Drop,
        exp.TruncateTable,
        exp.Command,  # various commands
        exp.Transaction,
        exp.Commit,
        exp.Rollback,
        exp.Grant,
        exp.Revoke,
    )


class SQLRunnerManager:
    """Validates and executes read-only SQL against a SQL connection from Connections Service."""  # noqa

    def __init__(
        self,
        sql_service: SQLRunnerService,
        connections_client: ConnectionsServiceClient,
        *,
        policy: SQLPolicy | None = None,
    ) -> None:
        """Initialize the manager."""
        self._svc = sql_service
        self._connections = connections_client
        self._policy = policy or SQLPolicy()

    # ---------------------------
    # Connections Service integration
    # ---------------------------

    async def _load_sqlalchemy_connection_info(
        self, connection_id: str
    ) -> SQLAConnectionInfo:
        """Fetch connection from Connections Service and convert to SQLAConnectionInfo."""  # noqa
        try:
            conn_obj = await self._connections.get_connection(connection_id)

        except ConnectionsServiceUnavailable as exc:
            # network/timeout/etc from the shared client
            logger.error(
                f"Connections Service unavailable while loading '{connection_id}': {exc}"  # noqa
            )
            raise HTTPException(
                status_code=502,
                detail="Connections service unavailable.",
            ) from exc

        except HTTPStatusError as exc:
            status = exc.response.status_code
            upstream_detail = None
            try:
                body = exc.response.json()
                if isinstance(body, dict):
                    upstream_detail = body.get("detail")
            except Exception:
                upstream_detail = None

            # 404: connection id not found -> return 404 to caller
            if status == 404:
                msg = upstream_detail or f"Connection '{connection_id}' not found."
                raise HTTPException(status_code=404, detail=msg) from exc

            # other 4xx: treat as bad request to our endpoint (client/config issue)
            if 400 <= status < 500:
                msg = upstream_detail or "Invalid request to connections service."
                raise HTTPException(status_code=400, detail=msg) from exc

            # 5xx from upstream
            raise HTTPException(
                status_code=502,
                detail="Connections service error.",
            ) from exc

        except Exception as exc:
            # true unknown failure
            logger.error(
                f"Unexpected error loading connection '{connection_id}' from Connections Service: {exc}"  # noqa
            )
            raise HTTPException(
                status_code=502,
                detail="Connections service unavailable.",
            ) from exc

        # Expected shape includes: {"id":..., "type":"sql", "config":{...}}
        ctype = (conn_obj.get("type") or "").lower()
        if ctype != "sql":
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Connection '{connection_id}' is type '{ctype}', "
                    "only 'sql' is supported by this endpoint."
                ),
            )

        cfg = conn_obj.get("config") or {}
        required = ("host", "port", "user", "password", "database")
        missing = [k for k in required if k not in cfg]
        if missing:
            raise HTTPException(
                status_code=400,
                detail=f"Connection '{connection_id}' SQL config missing fields: {missing}",  # noqa
            )

        return SQLAConnectionInfo(
            dialect="mssql+aioodbc",
            host=cfg["host"],
            port=int(cfg["port"]),
            user=cfg["user"],
            password=cfg["password"],
            database=cfg["database"],
        )

    # ---------------------------
    # SQL validation / limits
    # ---------------------------

    def _validate_single_readonly_statement(
        self, sql: str, *, read_dialect: str
    ) -> exp.Expression:
        if len(sql) > self._policy.max_sql_chars:
            raise SQLValidationError("SQL text is too large.")

        try:
            statements = sqlglot.parse(sql, read=read_dialect)
        except Exception as exc:
            raise SQLValidationError(f"SQL parse error: {exc}") from exc

        if len(statements) != 1:
            raise SQLValidationError("Only one SQL statement is allowed.")

        tree = statements[0]

        # Must be a query-like expression containing SELECT
        if not tree.find(exp.Select) and not isinstance(
            tree, (exp.Select, exp.With, exp.Union)
        ):
            raise SQLValidationError("Only read-only SELECT queries are allowed.")

        for node_type in self._policy.disallowed_nodes:
            if tree.find(node_type):
                raise SQLValidationError(
                    f"Disallowed SQL construct: {node_type.__name__}"
                )

        # Block SELECT INTO / temp materialization
        if tree.find(exp.Into):
            raise SQLValidationError(
                "SELECT INTO / temp-table materialization is not allowed."
            )

        return tree

    def _dialect_for_sqlglot(self, sqlalchemy_dialect: str) -> str:
        # Your runner currently builds mssql+aioodbc => use sqlglot 'tsql'
        d = sqlalchemy_dialect.lower()
        if d.startswith("mssql"):
            return "tsql"
        if d.startswith("postgresql"):
            return "postgres"
        if d.startswith("mysql") or d.startswith("mariadb"):
            return "mysql"
        if d.startswith("sqlite"):
            return "sqlite"
        return "ansi"

    def _has_row_cap(self, tree: exp.Expression) -> bool:
        Top = getattr(exp, "Top", None)
        Fetch = getattr(exp, "Fetch", None)

        has_limit = tree.find(exp.Limit) is not None
        has_top = tree.find(Top) is not None if Top else False
        has_fetch = tree.find(Fetch) is not None if Fetch else False

        return bool(has_limit or has_top or has_fetch)

    def _inject_row_cap(
        self, tree: exp.Expression, *, read_dialect: str, limit: int
    ) -> str:
        """Inject a row cap into the SQL and return modified SQL.

        For T-SQL, do a safe string-level injection of TOP (N) after SELECT.
        This avoids sqlglot version differences around TOP AST formatting.
        """
        limit = min(limit, self._policy.max_limit)

        # Render SQL from the AST first (normalized and single-statement)
        sql = tree.sql(dialect=read_dialect)

        if read_dialect == "tsql":
            # If query already has TOP/FETCH/OFFSET or LIMIT-equivalent, don't touch it
            # (the caller already checked _has_row_cap, but this is an extra guard)
            upper = sql.upper()
            if " TOP " in upper or " FETCH " in upper or " OFFSET " in upper:
                return sql

            # Insert TOP (N) right after SELECT (handles SELECT DISTINCT too)
            # Examples:
            #   SELECT 1 -> SELECT TOP (10) 1
            #   SELECT DISTINCT a -> SELECT DISTINCT TOP (10) a
            #
            # Regex: match "SELECT" + optional whitespace + optional "DISTINCT"
            m = re.match(r"(?is)^\s*SELECT\s+(DISTINCT\s+)?", sql)
            if not m:
                # Fallback to LIMIT style if it doesn't look like a normal SELECT
                return f"{sql} LIMIT {limit}"

            distinct_group = m.group(1) or ""
            # rebuild: "SELECT " + DISTINCT(if present) + "TOP (N) "
            injected = re.sub(
                r"(?is)^\s*SELECT\s+(DISTINCT\s+)?",
                f"SELECT {distinct_group}TOP ({limit}) ",
                sql,
                count=1,
            )
            return injected

        # Non-TSQL: safest approach across sqlglot versions is string-level LIMIT
        upper = sql.upper()
        # Don't add if already capped
        if " LIMIT " in upper or " FETCH " in upper or " OFFSET " in upper:
            return sql

        # Strip trailing semicolon (if any) before appending LIMIT
        sql_no_semicolon = re.sub(r";\s*$", "", sql)
        return f"{sql_no_semicolon} LIMIT {limit}"

    def _explain_sql(self, sql: str, *, sqlalchemy_dialect: str) -> str:
        d = sqlalchemy_dialect.lower()
        if d.startswith("mssql"):
            # Avoid multi-statement SHOWPLAN under single-statement policy by default
            raise HTTPException(
                status_code=400,
                detail="EXPLAIN is not supported for SQL Server in this endpoint.",
            )
        if d.startswith("postgresql"):
            return f"EXPLAIN (ANALYZE false, BUFFERS false) {sql}"
        if d.startswith("mysql") or d.startswith("mariadb"):
            return f"EXPLAIN {sql}"
        if d.startswith("sqlite"):
            return f"EXPLAIN QUERY PLAN {sql}"
        return f"EXPLAIN {sql}"

    # ---------------------------
    # Public API
    # ---------------------------

    async def run(self, req: SQLRunRequest) -> SQLRunResponse:
        """Validate and execute the SQLRunRequest, returning results."""
        info = await self._load_sqlalchemy_connection_info(req.connection_id)

        read_dialect = self._dialect_for_sqlglot(info.dialect)
        limit = min(req.limit, self._policy.max_limit)

        tree = self._validate_single_readonly_statement(
            req.sql, read_dialect=read_dialect
        )

        sql_to_run = req.sql
        if not self._has_row_cap(tree) and self._policy.require_limit:
            sql_to_run = self._inject_row_cap(
                tree, read_dialect=read_dialect, limit=limit
            )
            # Validate again post-mutation
            tree2 = self._validate_single_readonly_statement(
                sql_to_run, read_dialect=read_dialect
            )
            if not self._has_row_cap(tree2):
                raise HTTPException(
                    status_code=400,
                    detail="Query must include LIMIT/TOP/FETCH (row cap required).",
                )

        if req.explain:
            sql_to_run = self._explain_sql(sql_to_run, sqlalchemy_dialect=info.dialect)

        # Engine cache key: connection_id.
        engine = self._svc.get_or_create_engine(req.connection_id, info)

        logger.info(
            f"SQL run: connection_id={req.connection_id}, limit={limit}, explain={req.explain}"  # noqa
        )

        async for conn in self._svc.connect(engine):
            async with conn.begin():
                await self._svc.apply_session_guardrails(
                    conn, dialect_name=info.dialect, timeout_ms=req.timeout_ms
                )
                cols, rows, truncated = await self._svc.execute_text(
                    conn, sql=sql_to_run, params=req.params, limit=limit
                )
                return SQLRunResponse(
                    rowcount=len(rows),
                    columns=cols,
                    rows=rows,
                    truncated=truncated,
                )

        raise HTTPException(
            status_code=500, detail="Failed to acquire a database connection."
        )

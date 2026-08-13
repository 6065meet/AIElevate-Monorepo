# app/services/sql_runner_service.py
"""Async SQL runner service for executing read-only queries via SQLAlchemy."""

import base64
import datetime
import decimal
import time
from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Any
from urllib.parse import quote_plus

from library_ai_logging.logging_config import setup_logging
from sqlalchemy import text
from sqlalchemy.engine import URL
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine, create_async_engine

from app.core.metrics import QUERY_DURATION

logger = setup_logging()


class SQLRunnerServiceError(RuntimeError):
    """Base error for SQLRunnerService failures."""


@dataclass(frozen=True)
class SQLAConnectionInfo:
    """SQLAlchemy connection info derived from Connections Service SQLConfig."""

    dialect: str  # e.g. "mssql+aioodbc"
    host: str
    port: int
    user: str
    password: str
    database: str
    odbc_driver: str = "ODBC Driver 18 for SQL Server"
    trust_server_certificate: bool = True


class SQLRunnerService:
    """Manages SQLAlchemy engines and executes read-only queries."""

    def __init__(self, *, engine_echo: bool = False) -> None:
        """Initialize the service."""
        self._engine_echo = engine_echo
        self._engines: dict[str, AsyncEngine] = {}

    # ---------------------------
    # Engine management
    # ---------------------------

    def get_or_create_engine(
        self, cache_key: str, info: SQLAConnectionInfo
    ) -> AsyncEngine:
        """Get or create cached AsyncEngine for the given connection info."""
        if cache_key in self._engines:
            return self._engines[cache_key]

        dsn = self._build_dsn(info)
        engine = create_async_engine(
            dsn,
            echo=self._engine_echo,
            pool_pre_ping=True,
            future=True,
        )
        self._engines[cache_key] = engine
        return engine

    async def dispose_engine(self, cache_key: str) -> None:
        """Dispose and remove cached engine by cache key."""
        engine = self._engines.pop(cache_key, None)
        if engine is not None:
            await engine.dispose()

    async def connect(self, engine: AsyncEngine) -> AsyncIterator[AsyncConnection]:
        """Async context manager to get a connection from the engine."""
        conn = await engine.connect()
        try:
            yield conn
        finally:
            await conn.close()

    # ---------------------------
    # Guardrails (best-effort)
    # ---------------------------

    async def apply_session_guardrails(
        self,
        conn: AsyncConnection,
        *,
        dialect_name: str,
        timeout_ms: int,
    ) -> None:
        """Apply best-effort session-level guardrails like timeouts."""
        try:
            if dialect_name.startswith("mssql"):
                await conn.execute(text("SET LOCK_TIMEOUT 2000"))
                # Note: statement timeout for SQL Server is typically driver-level.
                # You can also add it to the ODBC connection string if desired.
            # Add postgres/mysql/etc here if you later support them.
        except Exception as exc:
            logger.warning(
                f"Failed to apply session guardrails for {dialect_name}: {exc}"
            )

    # ---------------------------
    # Execution
    # ---------------------------

    async def execute_text(
        self,
        conn: AsyncConnection,
        *,
        sql: str,
        params: dict[str, Any],
        limit: int,
    ) -> tuple[list[str], list[dict[str, Any]], bool]:
        """Execute SQLAlchemy text() statement with bound params, enforcing fetch cap.

        Returns (columns, rows, truncated).
        """
        start_time = time.time()
        status = "success"
        try:
            stmt = text(sql)
            result = await conn.execute(stmt, params)

            columns = list(result.keys())
            mappings = result.mappings()

            truncated = False
            fetched = mappings.fetchmany(limit + 1)
            if len(fetched) > limit:
                truncated = True
                fetched = fetched[:limit]

            rows_out: list[dict[str, Any]] = []
            for row in fetched:
                rows_out.append(
                    {k: self._safe_serialize(v) for k, v in dict(row).items()}
                )

            return columns, rows_out, truncated
        except Exception:
            status = "error"
            raise
        finally:
            duration = time.time() - start_time
            QUERY_DURATION.labels(query_type="sql", status=status).observe(duration)

    # ---------------------------
    # Helpers
    # ---------------------------

    def _build_dsn(self, info: SQLAConnectionInfo) -> str:
        if "mssql" in info.dialect:
            trust = "yes" if info.trust_server_certificate else "no"

            # IMPORTANT:
            # Use raw odbc_connect passthrough to match connection-manager behavior
            # while still enforcing encryption.
            odbc_connect = (
                f"DRIVER={{{info.odbc_driver}}};"
                f"SERVER={info.host},{info.port};"
                f"DATABASE={info.database};"
                f"UID={info.user};"
                f"PWD={quote_plus(info.password)};"
                f"Encrypt=yes;"
                f"TrustServerCertificate={trust};"
                f"LoginTimeout=30;"
                f"Connection Timeout=30;"
            )

            return (
                "mssql+aioodbc:///?odbc_connect="
                + quote_plus(odbc_connect)
            )

        # Non-MSSQL paths unchanged
        url = URL.create(
            info.dialect,
            username=info.user,
            password=info.password,
            host=info.host,
            port=info.port,
            database=info.database,
        )
        return str(url)

    def _safe_serialize(self, value: Any) -> Any:
        if isinstance(value, bytes):
            return base64.b64encode(value).decode("utf-8")
        if isinstance(value, (datetime.datetime, datetime.date, datetime.time)):
            return value.isoformat()
        if isinstance(value, decimal.Decimal):
            return float(value)
        if isinstance(value, (int, float, str, bool)) or value is None:
            return value
        return str(value)

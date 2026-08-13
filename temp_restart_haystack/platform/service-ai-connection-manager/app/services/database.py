"""Singleton SQL connection service using SQLAlchemy Core."""

import asyncio
import json
from typing import Any
from urllib.parse import quote_plus

from library_ai_logging.logging_config import setup_logging
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from sqlalchemy.pool import NullPool

from app.managers.exceptions import (
    DatabaseAuthenticationError,
    DatabaseConnectionError,
    DatabaseConnectionTimeout,
    DatabaseDriverNotFound,
)

# Add logger
logger = setup_logging()

DIALECT_MAPPING = {
    "postgres": "postgresql+asyncpg",
    "mysql": "mysql+aiomysql",
    "sql": "mssql+aioodbc",
    "mariadb": "mariadb+aiomysql",
    "mssql": "mssql+aioodbc",
    "sqlite": "sqlite+aiosqlite",
}

# Maps each unique password to a stable integer token so it never passes
# through a hash function (avoids CodeQL py/weak-sensitive-data-hashing).
_password_tokens: dict[str, int] = {}


def _password_token(password: str) -> int:
    """Return a stable integer token for the given password."""
    if password not in _password_tokens:
        _password_tokens[password] = len(_password_tokens)
    return _password_tokens[password]


class SQLConnectionService:
    """Singleton SQL connection service with connection pooling."""

    _instance = None
    _engines: dict[str, AsyncEngine] = {}
    _lock = asyncio.Lock()

    def __new__(cls):
        """Create singleton instance."""
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def _get_config_hash(self, config: dict) -> str:
        """Return a stable cache key for the config.

        Sensitive fields (password) are represented as an opaque integer
        token rather than passed through any hash function.
        """
        non_sensitive = {
            k: v for k, v in config.items() if k != "password"
        }
        token = _password_token(config.get("password", ""))
        return f"{json.dumps(non_sensitive, sort_keys=True)}:{token}"

    async def get_engine(self, dialect: str, config: dict) -> AsyncEngine:
        """Get or create an engine for the given dialect and configuration."""
        config_hash = self._get_config_hash(config)
        key = f"{dialect}:{config_hash}"

        async with self._lock:
            if key not in self._engines:
                driver = DIALECT_MAPPING.get(dialect)

                if not driver:
                    raise ValueError(f"Unsupported DB dialect: {dialect}")

                try:
                    dsn = self._build_dsn(driver, config)
                    logger.debug(
                        "Creating engine for %s with DSN: %s",
                        dialect,
                        self._safe_dsn(driver, dsn),
                    )
                    self._engines[key] = create_async_engine(
                        dsn, poolclass=NullPool, echo=False
                    )
                except Exception as e:
                    logger.error(
                        "Engine creation failed for %s: %s",
                        dialect,
                        str(e),
                        exc_info=True,
                    )
                    raise

        return self._engines[key]

    def _build_dsn(self, driver: str, config: dict) -> str:
        """Build the DSN string from config."""
        host = config["host"]
        port = config["port"]
        user = config["user"]
        password = config["password"]
        db = config["database"]

        if "mssql" in driver or "sql" in driver:
            safe_password = quote_plus(password)
            return (
                "mssql+aioodbc:///?odbc_connect="
                "DRIVER={ODBC Driver 18 for SQL Server};"
                f"SERVER={host},{port};"
                f"DATABASE={db};"
                f"UID={user};"
                f"PWD={safe_password};"
                "Encrypt=no"
            )

        return f"{driver}://{user}:{password}@{host}:{port}/{db}"

    def _safe_dsn(self, driver: str, dsn: str) -> str:
        """Return a DSN with password masked for logging."""
        if "mssql" in driver or "sql" in driver:
            parts = dsn.split(";")
            safe_parts = []
            for part in parts:
                if part.lower().startswith("pwd="):
                    safe_parts.append("PWD=*****")
                else:
                    safe_parts.append(part)
            return ";".join(safe_parts)
        else:
            if "@" in dsn:
                scheme, credentials_host = dsn.split("://", 1)
                if "@" in credentials_host:
                    credentials, host = credentials_host.split("@", 1)
                    if ":" in credentials:
                        user, _ = credentials.split(":", 1)
                        credentials = f"{user}:*****"
                    return f"{scheme}://{credentials}@{host}"
            return dsn

    async def scalar(
        self, dialect: str, config: dict, query: str, params: Any = None
    ) -> Any:
        """Execute a scalar query and return the result."""
        try:
            engine = await self.get_engine(dialect, config)
            async with engine.connect() as conn:
                logger.debug("Executing query: %s", query)
                if params:
                    result = await conn.execute(text(query), params)
                else:
                    result = await conn.execute(text(query))
                return result.scalar()
        except (SQLAlchemyError, DBAPIError) as e:
            orig_msg = str(e.orig) if hasattr(e, "orig") else str(e)
            logger.error("SQL query failed: %s", orig_msg, exc_info=True)

            if "IM002" in orig_msg:
                raise DatabaseDriverNotFound("ODBC driver not found") from e
            elif "08001" in orig_msg or "HYT00" in orig_msg:
                raise DatabaseConnectionTimeout("Connection timed out") from e
            elif "28000" in orig_msg:
                raise DatabaseAuthenticationError("Authentication failed") from e
            else:
                raise DatabaseConnectionError(f"Database error: {orig_msg}") from e
        except Exception as e:
            logger.error("Database operation failed: %s", str(e), exc_info=True)
            raise DatabaseConnectionError(
                f"Database connection failed: {str(e)}"
            ) from e

    async def close_all(self):
        """Close all engines and clear the cache."""
        async with self._lock:
            for engine in self._engines.values():
                try:
                    await engine.dispose()
                except Exception as e:
                    logger.error("Engine disposal failed: %s", str(e), exc_info=True)
            self._engines.clear()


# Create singleton instance
database_service = SQLConnectionService()

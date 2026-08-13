"""Manages PostgreSQL client lifecycle, readiness, and AKV persistence."""

import asyncio
import os
from dataclasses import dataclass
from typing import Any

import sqlalchemy as sa
from library_ai_logging.logging_config import setup_logging
from pydantic import SecretStr
from sqlalchemy.engine.url import URL
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import settings
from app.models.postgres_setup import PostgresConfigInput, PostgresConfigRecord

logger = setup_logging("service-ai-relational-data")


@dataclass(frozen=True)
class PostgresConfig:
    """Resolved PostgreSQL connection configuration."""

    host: str
    port: int
    user: str
    database: str


class PostgresConnectionManager:
    """Manages PostgreSQL client lifecycle and AKV persistence for DB credentials.

    Uses asyncio.Event-based readiness so the service can start without
    a live database and become ready later when credentials are applied
    and a connection test succeeds.
    """

    def __init__(self, akv_service: Any):
        """Initialize the manager with a given AKVService instance."""
        self._engine: AsyncEngine | None = None
        self._session_factory: async_sessionmaker[AsyncSession] | None = None
        self._ready = asyncio.Event()
        self._lock = asyncio.Lock()
        self._last_error: str | None = None
        self._config: PostgresConfig | None = None

        self._akv = akv_service

    # ── readiness ──────────────────────────────────────────────────

    def is_ready(self) -> bool:
        """Return True when the engine is initialized and passed its ping test."""
        return self._ready.is_set()

    async def wait_ready(self) -> None:
        """Wait until the engine is initialized and ready."""
        await self._ready.wait()

    @property
    def last_error(self) -> str | None:
        """Return the last connection error, if any."""
        return self._last_error

    @property
    def config(self) -> PostgresConfig | None:
        """Return the resolved connection config, or None if not yet resolved."""
        return self._config

    def mark_unhealthy(self, error: str) -> None:
        """Move the service into setup mode after a runtime DB failure."""
        self._ready.clear()
        self._last_error = error

    # ── engine / session access ────────────────────────────────────

    @property
    def engine(self) -> AsyncEngine:
        """Return the active SQLAlchemy engine."""
        if self._engine is None:
            raise RuntimeError("PostgreSQL engine not initialized")
        return self._engine

    @property
    def session_factory(self) -> async_sessionmaker[AsyncSession]:
        """Return the active SQLAlchemy session factory."""
        if self._session_factory is None:
            raise RuntimeError("PostgreSQL session factory not initialized")
        return self._session_factory

    # ── connection lifecycle ───────────────────────────────────────

    async def initialize(self) -> bool:
        """Fetch credentials from AKV, build engine, and test connectivity.

        Returns True when the engine is ready after this call.
        Does NOT raise on connection failure — the error is stored in
        ``last_error`` and the service can retry later via ``try_connect()``.
        """
        async with self._lock:
            return await self._do_initialize()

    async def _do_initialize(self) -> bool:
        """Resolve credentials, build an engine, and test connectivity."""
        logger.info(
            "Initializing PostgreSQL connection using AKV mode: %s",
            settings.AKV_MODE,
        )

        try:
            config = await asyncio.to_thread(self.load_config_from_akv)
        except Exception as e:
            self._last_error = f"AKV credential resolution failed: {e}"
            logger.error(self._last_error)
            return False

        return await self._apply_config(config, require_success=False)

    def load_config_from_akv(self) -> PostgresConfigInput:
        """Load PostgreSQL connection configuration from AKV secrets."""

        def fetch_secret(name: str) -> str:
            secret = self._akv.get_secret(name)
            if secret and secret.value:
                return secret.value
            raise ValueError(
                f"Secret '{name}' not found in AKV. Ensure it exists "
                "in Key Vault or AKV_STUB_INITIAL_VALUES."
            )

        database_secret = self._akv.get_secret("postgres-database")

        return PostgresConfigInput(
            host=fetch_secret("postgres-host"),
            port=int(fetch_secret("postgres-port")),
            user=fetch_secret("postgres-user"),
            password=fetch_secret("postgres-password"),
            database=(
                database_secret.value
                if database_secret and database_secret.value
                else settings.POSTGRES_DATABASE
            ),
        )

    async def test_connection(self, config: PostgresConfigInput) -> bool:
        """Test the provided PostgreSQL config without changing active state."""
        engine = self._build_engine(config)
        try:
            async with engine.begin() as conn:
                await conn.run_sync(
                    lambda sync_conn: sync_conn.execute(sa.text("SELECT 1"))
                )
            return True
        except Exception as e:
            logger.warning("PostgreSQL config test failed: %s", e)
            return False
        finally:
            await engine.dispose()

    async def apply_connection(self, config: PostgresConfigInput) -> None:
        """Validate and atomically apply a new PostgreSQL connection config."""
        async with self._lock:
            connected = await self._apply_config(config, require_success=True)
            if not connected:
                raise RuntimeError(self._last_error or "PostgreSQL ping failed")

    async def _apply_config(
        self, config: PostgresConfigInput, *, require_success: bool
    ) -> bool:
        """Build a new engine from config and swap it in after ping success."""
        old_engine = self._engine
        old_session_factory = self._session_factory
        old_config = self._config
        old_ready = self._ready.is_set()
        old_database = settings.POSTGRES_DATABASE

        self._config = PostgresConfig(
            host=config.host,
            port=config.port,
            user=config.user,
            database=config.database,
        )
        settings.POSTGRES_DATABASE = config.database
        os.environ["POSTGRES_DATABASE"] = config.database

        new_engine = self._build_engine(config)
        new_session_factory = async_sessionmaker(
            new_engine,
            class_=AsyncSession,
            expire_on_commit=False,
            autocommit=False,
            autoflush=False,
        )

        self._engine = new_engine
        self._session_factory = new_session_factory

        connected = await self._test_ping()
        if connected:
            self._last_error = None
            self._ready.set()
            if old_engine is not None and old_engine is not new_engine:
                await old_engine.dispose()
            logger.info(
                "PostgreSQL engine initialized and connection verified "
                "from AKV configuration."
            )
        else:
            if require_success:
                self._engine = old_engine
                self._session_factory = old_session_factory
                self._config = old_config
                settings.POSTGRES_DATABASE = old_database
                os.environ["POSTGRES_DATABASE"] = old_database
                if old_ready:
                    self._ready.set()
                await new_engine.dispose()
            elif old_engine is not None and old_engine is not new_engine:
                await old_engine.dispose()
            logger.warning(
                "PostgreSQL engine built but initial ping failed; "
                "will retry on next try_connect()"
            )

        return connected

    def _build_engine(self, config: PostgresConfigInput) -> AsyncEngine:
        """Create an async SQLAlchemy engine from PostgreSQL setup config."""
        password = (
            config.password.get_secret_value()
            if isinstance(config.password, SecretStr)
            else config.password
        )
        database_url = URL.create(
            "postgresql+asyncpg",
            username=config.user,
            password=password,
            host=config.host,
            port=config.port,
            database=config.database,
        )

        engine_kwargs: dict[str, Any] = {
            "echo": False,
            "pool_pre_ping": True,
            "pool_size": 10,
            "max_overflow": 20,
        }

        if settings.AKV_MODE == "remote":
            engine_kwargs["connect_args"] = {"ssl": "require"}

        return create_async_engine(database_url, **engine_kwargs)

    async def try_connect(self) -> bool:
        """Attempt to (re)connect using the already-resolved engine.

        Safe to call repeatedly — only runs when not already ready.
        """
        if self._ready.is_set():
            return True

        async with self._lock:
            if self._ready.is_set():
                return True

            if self._engine is None:
                return await self._do_initialize()

            return await self._test_ping()

    async def check_connection(self) -> bool:
        """Ping the active engine even when marked ready."""
        async with self._lock:
            return await self._test_ping()

    async def _test_ping(self) -> bool:
        """Ping the current engine and update readiness state."""
        if self._engine is None:
            return False

        try:
            async with self._engine.begin() as conn:
                await conn.run_sync(
                    lambda sync_conn: sync_conn.execute(sa.text("SELECT 1"))
                )
            self._ready.set()
            self._last_error = None
            return True
        except Exception as e:
            self._ready.clear()
            self._last_error = f"{type(e).__name__}: {e}"
            logger.warning("PostgreSQL ping failed: %s", self._last_error)
            return False

    def save_record_to_akv(self, record: PostgresConfigRecord) -> str:
        """Persist PostgreSQL config into individual AKV secrets."""
        cfg = record.config
        versions: dict[str, str] = {}
        try:
            versions["postgres-host"] = self._akv.set_secret("postgres-host", cfg.host)
            versions["postgres-port"] = self._akv.set_secret(
                "postgres-port", str(cfg.port)
            )
            versions["postgres-user"] = self._akv.set_secret("postgres-user", cfg.user)
            versions["postgres-password"] = self._akv.set_secret(
                "postgres-password", cfg.password
            )
            versions["postgres-database"] = self._akv.set_secret(
                "postgres-database", cfg.database
            )
        except Exception as e:
            logger.error("Failed to persist PostgreSQL secrets to AKV: %s", e)
            raise

        return "|".join(f"{k}:{v}" for k, v in versions.items())

    async def save_record_to_akv_async(self, record: PostgresConfigRecord) -> str:
        """Async wrapper for PostgreSQL AKV persistence."""
        return await asyncio.to_thread(self.save_record_to_akv, record)

    # ── teardown ───────────────────────────────────────────────────

    async def close(self) -> None:
        """Close the engine and AKV resources."""
        if self._engine is not None:
            await self._engine.dispose()
            self._engine = None
            self._session_factory = None
            self._ready.clear()

        if hasattr(self._akv, "aclose"):
            try:
                await self._akv.aclose()
            except Exception as e:
                logger.warning("Error closing AKV client: %s", e)

"""Bootstrap manager for running database migrations on startup."""

import asyncio
import subprocess
import sys
from pathlib import Path

import sqlalchemy as sa
from library_ai_logging.logging_config import setup_logging

logger = setup_logging("service-sre-virgo-data")


class BootstrapManager:
    """Manages database bootstrap and migration process."""

    def __init__(self):
        """Initialize bootstrap manager."""
        self.migrations_dir = Path(__file__).parent.parent.parent / "migrations"
        self.alembic_ini = self.migrations_dir / "alembic.ini"

    async def run_migrations(self) -> None:
        """Run Alembic migrations to upgrade database to head.

        Raises:
            RuntimeError: If migration process fails

        """
        logger.info("Starting database migrations...")

        if not self.alembic_ini.exists():
            raise RuntimeError(
                f"Alembic configuration not found at {self.alembic_ini}"
            )

        try:
            # Run alembic upgrade head
            result = subprocess.run(
                [
                    sys.executable,
                    "-m",
                    "alembic",
                    "-c",
                    str(self.alembic_ini),
                    "upgrade",
                    "head",
                ],
                cwd=str(self.migrations_dir.parent),
                capture_output=True,
                text=True,
                check=True,
            )

            logger.info("Database migrations completed successfully")
            if result.stdout:
                logger.debug(f"Migration output: {result.stdout}")

        except subprocess.CalledProcessError as e:
            error_msg = f"Migration failed: {e.stderr}"
            logger.error(error_msg, exc_info=True)
            raise RuntimeError(error_msg) from e
        except Exception as e:
            error_msg = f"Unexpected error during migration: {str(e)}"
            logger.error(error_msg, exc_info=True)
            raise RuntimeError(error_msg) from e

    async def verify_database_connection(self) -> bool:
        """Verify database connection is working with automatic retry.

        This method will retry indefinitely with 30-second delays between
        attempts until a successful connection is established.

        Returns:
            bool: True if connection is successful (always returns True
                after eventual success)

        """
        from app.core.database import engine

        attempt = 0
        while True:
            attempt += 1
            try:
                async with engine.connect() as conn:
                    await conn.execute(sa.text("SELECT 1"))
                logger.info(
                    "Database connection verified successfully",
                    metadata={"attempt": attempt}
                )
                return True
            except Exception as e:
                logger.error(
                    "Database connection failed - will retry in 30 seconds",
                    metadata={
                        "attempt": attempt,
                        "error": str(e),
                        "error_type": type(e).__name__,
                    },
                    exc_info=True,
                )
                await asyncio.sleep(30)

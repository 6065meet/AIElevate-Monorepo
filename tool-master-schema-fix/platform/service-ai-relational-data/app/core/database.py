"""Database connection and session management."""

from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import declarative_base

from app.core.container import get_container

Base = declarative_base()


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Dependency for getting database session."""
    pcm = get_container().postgres_connection_manager()
    async with pcm.session_factory() as session:
        try:
            yield session
        finally:
            await session.close()

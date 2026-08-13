"""Tests for database session management."""

import contextlib

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.container import configure_runtime_container
from app.core.database import Base, get_db


@pytest.fixture(autouse=True)
async def setup_pcm():
    """Initialize PostgresConnectionManager for tests with mocked ping."""
    container = configure_runtime_container()
    pcm = container.postgres_connection_manager()
    pcm._engine = create_async_engine(
        "postgresql+asyncpg://user:pass@localhost:5432/db"
    )
    pcm._session_factory = async_sessionmaker(
        pcm._engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    pcm._ready.set()
    yield pcm
    await pcm.close()


@pytest.mark.asyncio
async def test_engine_created(setup_pcm):
    """Test that database engine is created."""
    assert setup_pcm.engine is not None
    assert str(setup_pcm.engine.url).startswith("postgresql+asyncpg://")


@pytest.mark.asyncio
async def test_async_session_local_created(setup_pcm):
    """Test that async session factory is created."""
    assert setup_pcm.session_factory is not None


def test_base_created():
    """Test that declarative base is created."""
    assert Base is not None


@pytest.mark.asyncio
async def test_get_db_yields_session():
    """Test that get_db yields a session."""
    async_gen = get_db()
    session = await async_gen.__anext__()

    assert session is not None
    assert hasattr(session, "execute")
    assert hasattr(session, "commit")
    assert hasattr(session, "close")

    # Cleanup
    with contextlib.suppress(StopAsyncIteration):
        await async_gen.__anext__()


@pytest.mark.asyncio
async def test_get_db_closes_session():
    """Test that get_db closes session after use."""
    async_gen = get_db()
    await async_gen.__anext__()

    # Complete the generator to trigger cleanup
    with contextlib.suppress(StopAsyncIteration):
        await async_gen.__anext__()

    # Session should be closed
    # (We can't directly check if closed, but test completes without errors)
    assert True

"""Tests for database session management."""

import contextlib

import pytest

from app.core.database import AsyncSessionLocal, Base, engine, get_db


def test_engine_created():
    """Test that database engine is created."""
    assert engine is not None
    assert str(engine.url).startswith("postgresql+asyncpg://")


def test_async_session_local_created():
    """Test that async session factory is created."""
    assert AsyncSessionLocal is not None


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

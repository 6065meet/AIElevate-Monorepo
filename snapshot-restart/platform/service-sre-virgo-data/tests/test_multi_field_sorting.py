"""Tests for multi-field sorting functionality."""

import pytest
from sqlalchemy import Column, Integer, String
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.services.base_crud import BaseCRUDService

Base = declarative_base()


class TestModel(Base):
    """Test model for multi-field sorting."""

    __tablename__ = "test_sorting"

    id = Column(Integer, primary_key=True)
    status = Column(String)
    name = Column(String)
    priority = Column(Integer)


@pytest.mark.asyncio
async def test_multi_field_sorting_single_order():
    """Test sorting by multiple fields with single order applied to all."""
    # Create in-memory async SQLite database
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async_session = sessionmaker(
        engine, class_=AsyncSession, expire_on_commit=False
    )

    async with async_session() as session:
        # Insert test data
        records = [
            TestModel(id=1, status="Active", name="Charlie", priority=2),
            TestModel(id=2, status="Active", name="Alice", priority=1),
            TestModel(id=3, status="Inactive", name="Bob", priority=3),
            TestModel(id=4, status="Active", name="Bob", priority=2),
        ]
        for record in records:
            session.add(record)
        await session.commit()

        # Test multi-field sorting with single order
        crud = BaseCRUDService(TestModel)
        results = await crud.get_multi(
            session,
            skip=0,
            limit=10,
            sort_by="status,name",
            sort_order="asc",
        )

        # Should be sorted by status asc, then name asc
        assert len(results) == 4
        assert results[0].status == "Active" and results[0].name == "Alice"
        assert results[1].status == "Active" and results[1].name == "Bob"
        assert results[2].status == "Active" and results[2].name == "Charlie"
        assert results[3].status == "Inactive" and results[3].name == "Bob"

    await engine.dispose()


@pytest.mark.asyncio
async def test_multi_field_sorting_multiple_orders():
    """Test sorting by multiple fields with different orders."""
    # Create in-memory async SQLite database
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async_session = sessionmaker(
        engine, class_=AsyncSession, expire_on_commit=False
    )

    async with async_session() as session:
        # Insert test data
        records = [
            TestModel(id=1, status="Active", name="Charlie", priority=2),
            TestModel(id=2, status="Active", name="Alice", priority=1),
            TestModel(id=3, status="Inactive", name="Bob", priority=3),
            TestModel(id=4, status="Active", name="Bob", priority=2),
        ]
        for record in records:
            session.add(record)
        await session.commit()

        # Test multi-field sorting with different orders
        crud = BaseCRUDService(TestModel)
        results = await crud.get_multi(
            session,
            skip=0,
            limit=10,
            sort_by="status,name",
            sort_order="asc,desc",
        )

        # Should be sorted by status asc, then name desc
        assert len(results) == 4
        assert results[0].status == "Active" and results[0].name == "Charlie"
        assert results[1].status == "Active" and results[1].name == "Bob"
        assert results[2].status == "Active" and results[2].name == "Alice"
        assert results[3].status == "Inactive" and results[3].name == "Bob"

    await engine.dispose()


@pytest.mark.asyncio
async def test_multi_field_sorting_three_fields():
    """Test sorting by three fields."""
    # Create in-memory async SQLite database
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async_session = sessionmaker(
        engine, class_=AsyncSession, expire_on_commit=False
    )

    async with async_session() as session:
        # Insert test data
        records = [
            TestModel(id=1, status="Active", name="Charlie", priority=2),
            TestModel(id=2, status="Active", name="Alice", priority=1),
            TestModel(id=3, status="Inactive", name="Bob", priority=3),
            TestModel(id=4, status="Active", name="Bob", priority=2),
            TestModel(id=5, status="Active", name="Bob", priority=1),
        ]
        for record in records:
            session.add(record)
        await session.commit()

        # Test sorting by status, name, then priority
        crud = BaseCRUDService(TestModel)
        results = await crud.get_multi(
            session,
            skip=0,
            limit=10,
            sort_by="status,name,priority",
            sort_order="asc,asc,desc",
        )

        # Should be sorted by status asc, name asc, priority desc
        assert len(results) == 5
        assert (
            results[0].status == "Active"
            and results[0].name == "Alice"
            and results[0].priority == 1
        )
        assert (
            results[1].status == "Active"
            and results[1].name == "Bob"
            and results[1].priority == 2
        )
        assert (
            results[2].status == "Active"
            and results[2].name == "Bob"
            and results[2].priority == 1
        )
        assert (
            results[3].status == "Active"
            and results[3].name == "Charlie"
            and results[3].priority == 2
        )
        assert (
            results[4].status == "Inactive"
            and results[4].name == "Bob"
            and results[4].priority == 3
        )

    await engine.dispose()

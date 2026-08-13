"""Extended tests for BaseCRUDService to improve coverage."""

from datetime import datetime
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest
from pydantic import BaseModel
from sqlalchemy import Column, DateTime, String
from sqlalchemy.dialects.postgresql import UUID

from app.core.database import Base
from app.services.base_crud import BaseCRUDService


class TestModelExtended(Base):
    """Test model with additional fields."""

    __tablename__ = "test_items_extended"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    name = Column(String)
    status = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)


class TestCreateSchema(BaseModel):
    """Schema for creating test items."""

    name: str
    status: str


class TestUpdateSchema(BaseModel):
    """Schema for updating test items."""

    name: str | None = None
    status: str | None = None


@pytest.mark.asyncio
async def test_get_multi_with_default_sorting():
    """Test get_multi uses created_at for default sorting."""
    service = BaseCRUDService(TestModelExtended)
    mock_db = AsyncMock()
    
    # Mock the query execution
    mock_result = MagicMock()
    mock_scalars = MagicMock()
    mock_scalars.all.return_value = []
    mock_result.scalars.return_value = mock_scalars
    mock_db.execute = AsyncMock(return_value=mock_result)
    
    result = await service.get_multi(mock_db, skip=0, limit=10)
    
    assert result == []
    assert mock_db.execute.called


@pytest.mark.asyncio
async def test_get_multi_without_sorting_no_created_at():
    """Test get_multi on model without created_at field."""
    # Create a model without created_at
    class SimpleModel(Base):
        __tablename__ = "simple_items"
        id = Column(UUID(as_uuid=True), primary_key=True)
        name = Column(String)
    
    service = BaseCRUDService(SimpleModel)
    mock_db = AsyncMock()
    
    mock_result = MagicMock()
    mock_scalars = MagicMock()
    mock_scalars.all.return_value = []
    mock_result.scalars.return_value = mock_scalars
    mock_db.execute = AsyncMock(return_value=mock_result)
    
    result = await service.get_multi(mock_db)
    
    assert result == []


@pytest.mark.asyncio
async def test_get_multi_with_invalid_sort_field():
    """Test get_multi ignores invalid sort fields."""
    service = BaseCRUDService(TestModelExtended)
    mock_db = AsyncMock()
    
    mock_result = MagicMock()
    mock_scalars = MagicMock()
    mock_scalars.all.return_value = []
    mock_result.scalars.return_value = mock_scalars
    mock_db.execute = AsyncMock(return_value=mock_result)
    
    # Try to sort by non-existent field
    result = await service.get_multi(
        mock_db,
        sort_by="nonexistent_field",
        sort_order="asc"
    )
    
    assert result == []


@pytest.mark.asyncio
async def test_delete_existing_object():
    """Test deleting an existing object."""
    service = BaseCRUDService(TestModelExtended)
    mock_db = AsyncMock()
    
    # Create a mock object
    mock_obj = TestModelExtended(id=uuid4(), name="test", status="active")
    
    # Mock get to return the object
    service.get = AsyncMock(return_value=mock_obj)
    
    result = await service.delete(mock_db, id=mock_obj.id)
    
    assert result == mock_obj
    mock_db.delete.assert_called_once_with(mock_obj)
    mock_db.commit.assert_called_once()


@pytest.mark.asyncio
async def test_delete_nonexistent_object():
    """Test deleting a non-existent object returns None."""
    service = BaseCRUDService(TestModelExtended)
    mock_db = AsyncMock()
    
    # Mock get to return None
    service.get = AsyncMock(return_value=None)
    
    result = await service.delete(mock_db, id=uuid4())
    
    assert result is None
    mock_db.delete.assert_not_called()


@pytest.mark.asyncio
async def test_count_with_filters():
    """Test count with filters applied."""
    service = BaseCRUDService(TestModelExtended)
    mock_db = AsyncMock()
    
    mock_result = MagicMock()
    mock_result.scalar_one.return_value = 5
    mock_db.execute = AsyncMock(return_value=mock_result)
    
    count = await service.count(mock_db, filters={"status": "active"})
    
    assert count == 5
    mock_db.execute.assert_called_once()


@pytest.mark.asyncio
async def test_count_without_filters():
    """Test count without filters."""
    service = BaseCRUDService(TestModelExtended)
    mock_db = AsyncMock()
    
    mock_result = MagicMock()
    mock_result.scalar_one.return_value = 10
    mock_db.execute = AsyncMock(return_value=mock_result)
    
    count = await service.count(mock_db)
    
    assert count == 10


@pytest.mark.asyncio
async def test_count_with_invalid_filters():
    """Test count with filters that don't match."""
    service = BaseCRUDService(TestModelExtended)
    mock_db = AsyncMock()
    
    mock_result = MagicMock()
    mock_result.scalar_one.return_value = 0
    mock_db.execute = AsyncMock(return_value=mock_result)
    
    count = await service.count(mock_db, filters={"invalid_field": "value"})
    
    assert count == 0

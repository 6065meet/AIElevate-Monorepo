"""Tests for base CRUD service."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from pydantic import BaseModel

from app.services.base_crud import BaseCRUDService


# Mock Pydantic schemas for testing
class MockCreate(BaseModel):
    """Mock schema for creating."""

    name: str
    value: str | None = None


class MockUpdate(BaseModel):
    """Mock schema for updating."""

    name: str | None = None
    value: str | None = None


@pytest.fixture
def mock_model():
    """Create a mock SQLAlchemy model."""
    model = MagicMock()
    model.__name__ = "MockModel"
    model.id = MagicMock()
    model.name = MagicMock()
    model.value = MagicMock()
    return model


@pytest.fixture
def crud_service(mock_model):
    """Create CRUD service with mock model."""
    return BaseCRUDService[MagicMock, MockCreate, MockUpdate](model=mock_model)


@pytest.fixture
def mock_db_session():
    """Create mock database session."""
    session = AsyncMock()
    session.add = MagicMock()
    return session


@pytest.mark.asyncio
async def test_crud_create(crud_service, mock_db_session, mock_model):
    """Test creating a new record."""
    create_data = MockCreate(name="New Item", value="New Value")
    mock_obj = MagicMock()
    mock_obj.name = "New Item"
    mock_obj.value = "New Value"
    mock_model.return_value = mock_obj

    result = await crud_service.create(mock_db_session, obj_in=create_data)

    assert result is not None
    mock_db_session.add.assert_called_once()
    mock_db_session.commit.assert_called_once()
    mock_db_session.refresh.assert_called_once()


@pytest.mark.asyncio
async def test_crud_update_with_schema(crud_service, mock_db_session):
    """Test updating a record with Pydantic schema."""
    mock_obj = MagicMock()
    mock_obj.name = "Old Name"
    update_data = MockUpdate(name="Updated Name")

    result = await crud_service.update(
        mock_db_session, db_obj=mock_obj, obj_in=update_data
    )

    assert result is not None
    mock_db_session.add.assert_called_once_with(mock_obj)
    mock_db_session.commit.assert_called_once()
    mock_db_session.refresh.assert_called_once()


@pytest.mark.asyncio
async def test_crud_update_with_dict(crud_service, mock_db_session):
    """Test updating a record with dictionary."""
    mock_obj = MagicMock()
    mock_obj.value = "Old Value"
    update_data = {"value": "Updated Value"}

    result = await crud_service.update(
        mock_db_session, db_obj=mock_obj, obj_in=update_data
    )

    assert result is not None
    mock_db_session.add.assert_called_once_with(mock_obj)
    mock_db_session.commit.assert_called_once()

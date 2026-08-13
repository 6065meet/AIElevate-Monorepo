"""Extended tests for dynamic router factory functions."""

from pydantic import BaseModel

from app.api.v1.endpoints.dynamic_router_factory import (
    _create_entity_router,
    _create_input_schema,
)


class SampleModel(BaseModel):
    """Sample model for testing."""

    id: str
    name: str
    email: str
    created_at: str
    updated_at: str


def test_create_input_schema_excludes_fields():
    """Test that _create_input_schema properly excludes specified fields."""
    schema = _create_input_schema(
        SampleModel,
        "SampleCreate",
        {"id", "created_at", "updated_at"}
    )
    
    # Check that excluded fields are not in the schema
    assert "id" not in schema.model_fields
    assert "created_at" not in schema.model_fields
    assert "updated_at" not in schema.model_fields
    
    # Check that included fields are present
    assert "name" in schema.model_fields
    assert "email" in schema.model_fields


def test_create_input_schema_name():
    """Test that _create_input_schema uses correct schema name."""
    schema = _create_input_schema(
        SampleModel,
        "TestSchema",
        {"id"}
    )
    
    assert schema.__name__ == "TestSchema"


def test_create_entity_router_pluralization_standard():
    """Test router creation with standard pluralization."""
    from unittest.mock import MagicMock
    
    mock_service = MagicMock()
    router = _create_entity_router("User", SampleModel, mock_service)
    
    # Check that router prefix is pluralized correctly
    assert router.prefix == "/users"
    assert router.tags == ["Users"]


def test_create_entity_router_pluralization_ending_y():
    """Test router creation with 'y' ending pluralization."""
    from unittest.mock import MagicMock
    
    mock_service = MagicMock()
    router = _create_entity_router("Company", SampleModel, mock_service)
    
    # Company should become companies
    assert router.prefix == "/companies"


def test_create_entity_router_pluralization_ending_s():
    """Test router creation with 's' ending pluralization."""
    from unittest.mock import MagicMock
    
    mock_service = MagicMock()
    router = _create_entity_router("Status", SampleModel, mock_service)
    
    # Status should become statuses
    assert router.prefix == "/statuses"


def test_create_entity_router_has_all_endpoints():
    """Test that created router has all CRUD endpoints."""
    from unittest.mock import MagicMock
    
    mock_service = MagicMock()
    router = _create_entity_router("Item", SampleModel, mock_service)
    
    # Check that router has routes
    assert len(router.routes) > 0
    
    # Collect all paths and methods
    paths_and_methods = [(route.path, route.methods) for route in router.routes]
    
    # Check for expected endpoints
    paths = [p for p, _ in paths_and_methods]
    assert "/items" in paths  # List and Create
    assert "/items/{entity_id}" in paths  # Get, Update, Delete

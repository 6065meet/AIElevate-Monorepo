"""Tests for dynamic router factory."""

from unittest.mock import AsyncMock, patch
from uuid import UUID

import pytest
from pydantic import BaseModel

from app.api.v1.endpoints.dynamic_router_factory import (
    _create_entity_router,
    _create_input_schema,
    create_dynamic_routers,
)


# Mock Pydantic model for testing
class MockEntity(BaseModel):
    """Mock entity model."""

    id: UUID
    name: str
    description: str | None = None
    created_at: str
    updated_at: str


class MockEntityStatus(BaseModel):
    """Mock entity with status ending in 's'."""

    id: UUID
    status: str
    created_at: str
    updated_at: str


class MockEntityCategory(BaseModel):
    """Mock entity ending in 'y'."""

    id: UUID
    category: str
    created_at: str
    updated_at: str


@pytest.fixture
def mock_service():
    """Create a mock CRUD service."""
    service = AsyncMock()
    service.count = AsyncMock(return_value=10)
    service.get_multi = AsyncMock(return_value=[])
    service.get = AsyncMock()
    service.create = AsyncMock()
    service.update = AsyncMock()
    service.delete = AsyncMock()
    return service


@pytest.fixture
def mock_db_session():
    """Create mock database session."""
    return AsyncMock()


class TestCreateInputSchema:
    """Tests for _create_input_schema function."""

    def test_create_input_schema_excludes_fields(self):
        """Test that specified fields are excluded from input schema."""
        schema = _create_input_schema(
            MockEntity,
            "MockEntityCreate",
            {"id", "created_at", "updated_at"},
        )

        # Check that excluded fields are not in the schema
        assert "id" not in schema.model_fields
        assert "created_at" not in schema.model_fields
        assert "updated_at" not in schema.model_fields

        # Check that included fields are present
        assert "name" in schema.model_fields
        assert "description" in schema.model_fields

    def test_create_input_schema_preserves_field_types(self):
        """Test that field types are preserved in input schema."""
        schema = _create_input_schema(
            MockEntity,
            "MockEntityCreate",
            {"id", "created_at", "updated_at"},
        )

        # Verify field types are preserved
        assert schema.model_fields["name"].annotation is str
        # Optional field should preserve the union type
        assert "description" in schema.model_fields


class TestCreateEntityRouter:
    """Tests for _create_entity_router function."""

    def test_router_path_pluralization_standard(self, mock_service):
        """Test standard pluralization (user -> users)."""
        router = _create_entity_router("User", MockEntity, mock_service)
        assert router.prefix == "/users"

    def test_router_path_pluralization_ending_y(self, mock_service):
        """Test pluralization for words ending in 'y' (category -> categories)."""
        router = _create_entity_router("Category", MockEntityCategory, mock_service)
        assert router.prefix == "/categories"

    def test_router_path_pluralization_ending_s(self, mock_service):
        """Test pluralization for words ending in 's' (status -> statuses)."""
        router = _create_entity_router("Status", MockEntityStatus, mock_service)
        assert router.prefix == "/statuses"

    def test_router_has_all_crud_routes(self, mock_service):
        """Test that router has all CRUD endpoints."""
        router = _create_entity_router("MockEntity", MockEntity, mock_service)

        # Extract route paths and methods (paths include the router prefix)
        routes = [(route.path, list(route.methods)) for route in router.routes]
        
        # Count method types for verification
        methods_found = {}
        for path, methods in routes:
            for method in methods:
                key = (path, method)
                methods_found[key] = True
        
        # Verify we have all CRUD operations
        assert ("/mockentities", "GET") in methods_found  # List
        assert ("/mockentities", "POST") in methods_found  # Create
        assert ("/mockentities/{entity_id}", "GET") in methods_found  # Get by ID
        assert ("/mockentities/{entity_id}", "PUT") in methods_found  # Update
        assert ("/mockentities/{entity_id}", "PATCH") in methods_found  # Patch
        assert ("/mockentities/{entity_id}", "DELETE") in methods_found  # Delete


class TestCreateDynamicRouters:
    """Tests for create_dynamic_routers function."""

    @patch("app.api.v1.endpoints.dynamic_router_factory.service_factory")
    def test_create_dynamic_routers_success(self, mock_factory):
        """Test creating routers for all entities."""
        mock_service = AsyncMock()
        mock_factory.get_all_services.return_value = {"MockEntity": mock_service}
        mock_factory.get_pydantic_model.return_value = MockEntity

        routers = create_dynamic_routers()

        assert len(routers) == 1
        assert routers[0].prefix == "/mockentities"
        mock_factory.get_all_services.assert_called_once()
        mock_factory.get_pydantic_model.assert_called_once_with("MockEntity")

    @patch("app.api.v1.endpoints.dynamic_router_factory.service_factory")
    def test_create_dynamic_routers_no_pydantic_model(self, mock_factory):
        """Test handling entities without Pydantic models."""
        mock_service = AsyncMock()
        mock_factory.get_all_services.return_value = {"MockEntity": mock_service}
        mock_factory.get_pydantic_model.return_value = None

        routers = create_dynamic_routers()

        assert len(routers) == 0

    @patch("app.api.v1.endpoints.dynamic_router_factory.service_factory")
    def test_create_dynamic_routers_handles_errors(self, mock_factory):
        """Test that errors for individual entities don't stop router creation."""
        mock_service = AsyncMock()
        mock_factory.get_all_services.return_value = {
            "Entity1": mock_service,
            "Entity2": mock_service,
        }

        # First entity succeeds, second fails
        mock_factory.get_pydantic_model.side_effect = [MockEntity, Exception("Error")]

        routers = create_dynamic_routers()

        # Should still create router for first entity
        assert len(routers) == 1

    @patch("app.api.v1.endpoints.dynamic_router_factory.service_factory")
    def test_create_dynamic_routers_empty_services(self, mock_factory):
        """Test handling when no services are available."""
        mock_factory.get_all_services.return_value = {}

        routers = create_dynamic_routers()

        assert len(routers) == 0

    @patch("app.api.v1.endpoints.dynamic_router_factory.service_factory")
    def test_create_dynamic_routers_factory_error(self, mock_factory):
        """Test handling when service factory throws error."""
        mock_factory.get_all_services.side_effect = Exception("Factory error")

        routers = create_dynamic_routers()

        # Should return empty list instead of crashing
        assert len(routers) == 0

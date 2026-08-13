"""Tests for openapi utils."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.utils.openapi_utils import (
    ServiceInfo,
    fetch_service_schema,
    generate_combined_schema,
    setup_combined_docs,
    update_refs,
)


class TestServiceInfo:
    """Test cases for the ServiceInfo class."""

    def test_init_with_display_name(self):
        """Test initialization with an explicit display name."""
        service = ServiceInfo(
            url="http://example.com", name="test_service", display_name="Test Service"
        )
        assert service.url == "http://example.com"
        assert service.name == "test_service"
        assert service.display_name == "Test Service"

    def test_init_without_display_name(self):
        """Test initialization with auto-generated display name."""
        service = ServiceInfo(url="http://example.com", name="test_service")
        assert service.display_name == "Test Service"


class TestUpdateRefs:
    """Test cases for the update_refs function."""

    def test_update_refs_in_dict(self):
        """Test reference updating in a simple dictionary."""
        test_obj = {"$ref": "#/components/schemas/TestSchema"}
        update_refs(test_obj, "service_name")
        assert test_obj["$ref"] == "#/components/schemas/service_name_TestSchema"

    def test_update_refs_in_nested_dict(self):
        """Test reference updating in a nested dictionary."""
        test_obj = {"outer": {"$ref": "#/components/schemas/TestSchema"}}
        update_refs(test_obj, "service_name")
        assert (
            test_obj["outer"]["$ref"] == "#/components/schemas/service_name_TestSchema"
        )

    def test_update_refs_in_list(self):
        """Test reference updating in a list of dictionaries."""
        test_obj = [{"$ref": "#/components/schemas/TestSchema"}]
        update_refs(test_obj, "service_name")
        assert test_obj[0]["$ref"] == "#/components/schemas/service_name_TestSchema"

    def test_no_update_for_other_refs(self):
        """Test that non-component references are not modified."""
        test_obj = {"$ref": "external/path/to/schema"}
        update_refs(test_obj, "service_name")
        assert test_obj["$ref"] == "external/path/to/schema"


class TestFetchServiceSchema:
    """Test cases for the fetch_service_schema function."""

    @pytest.mark.asyncio
    @patch("app.utils.openapi_utils.httpx.AsyncClient")
    async def test_fetch_service_schema_success(self, mock_client):
        """Test successful schema fetching and transformation."""
        # Setup mock
        mock_instance = AsyncMock()
        mock_client.return_value.__aenter__.return_value = mock_instance

        mock_response = MagicMock()
        mock_response.json.return_value = {
            "paths": {
                "/test": {
                    "get": {
                        "operationId": "test_operation",
                        "summary": "Test summary",
                        "tags": ["Original Tag"],
                        "responses": {
                            "200": {
                                "content": {
                                    "application/json": {
                                        "schema": {
                                            "$ref": "#/components/schemas/TestSchema"
                                        }
                                    }
                                }
                            }
                        },
                    }
                }
            },
            "components": {
                "schemas": {
                    "TestSchema": {
                        "type": "object",
                        "properties": {"test": {"type": "string"}},
                    }
                }
            },
        }
        mock_response.raise_for_status = AsyncMock()
        mock_instance.get.return_value = mock_response

        # Call the function
        service = ServiceInfo(url="http://example.com", name="test_service")
        result = await fetch_service_schema(service)

        # Verify the mocks were called correctly
        mock_instance.get.assert_called_once_with("http://example.com/openapi.json")

        # Check the result
        assert "/test_service/test" in result["paths"]
        assert result["paths"]["/test_service/test"]["get"]["tags"] == [
            "Test Service API"
        ]
        assert (
            result["paths"]["/test_service/test"]["get"]["operationId"]
            == "test_service_test_operation"
        )
        assert (
            result["paths"]["/test_service/test"]["get"]["summary"]
            == "[Test Service] Test summary"
        )
        assert (
            result["paths"]["/test_service/test"]["get"]["responses"]["200"]["content"][
                "application/json"
            ]["schema"]["$ref"]
            == "#/components/schemas/test_service_TestSchema"
        )

    @pytest.mark.asyncio
    @patch("app.utils.openapi_utils.logger")
    @patch("app.utils.openapi_utils.httpx.AsyncClient")
    async def test_fetch_service_schema_error(self, mock_client, mock_logger):
        """Test error handling when schema fetching fails."""
        # Setup mock to raise an exception
        mock_instance = AsyncMock()
        mock_client.return_value.__aenter__.return_value = mock_instance
        mock_instance.get.side_effect = Exception("Test error")

        # Call the function
        service = ServiceInfo(url="http://example.com", name="test_service")
        result = await fetch_service_schema(service)

        # Verify logger was called
        mock_logger.error.assert_called_once_with(
            "Error fetching schema for test_service: Test error"
        )

        # Check empty result is returned
        assert result == {"paths": {}, "components": {}, "tags": []}


class TestGenerateCombinedSchema:
    """Test cases for the generate_combined_schema function."""

    @pytest.mark.asyncio
    @patch("app.utils.openapi_utils.fetch_service_schema")
    async def test_generate_combined_schema(self, mock_fetch):
        """Test merging of multiple service schemas."""
        # Setup mock
        service1 = ServiceInfo(url="http://service1.com", name="service1")
        service2 = ServiceInfo(url="http://service2.com", name="service2")

        mock_fetch.side_effect = [
            {
                "paths": {"/path1": {"get": {}}},
                "tags": [{"name": "Service1 API"}],
                "components": {"schemas": {"Schema1": {}}},
            },
            {
                "paths": {"/path2": {"get": {}}},
                "tags": [{"name": "Service2 API"}],
                "components": {"schemas": {"Schema2": {}}},
            },
        ]

        # Call the function
        result = await generate_combined_schema([service1, service2])

        # Verify
        assert "/path1" in result["paths"]
        assert "/path2" in result["paths"]
        assert len(result["tags"]) == 2
        assert "service1_Schema1" in result["components"]["schemas"]
        assert "service2_Schema2" in result["components"]["schemas"]


class TestSetupCombinedDocs:
    """Test cases for the setup_combined_docs function."""

    @patch("app.utils.openapi_utils.generate_combined_schema")
    def test_setup_combined_docs(self, mock_generate):
        """Test FastAPI route setup for combined documentation."""
        # Setup
        app = FastAPI()
        services = [
            ServiceInfo(url="http://service1.com", name="service1"),
            ServiceInfo(url="http://service2.com", name="service2"),
        ]

        mock_generate.return_value = {"openapi": "3.0.2", "paths": {}}

        # Call the function
        setup_combined_docs(app, services)

        # Test the endpoints
        client = TestClient(app)

        # Get the docs HTML
        response = client.get("/docs")
        assert response.status_code == 200
        assert "Gateway API - All Services" in response.text

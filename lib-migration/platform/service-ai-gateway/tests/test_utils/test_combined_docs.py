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
    @patch("app.utils.openapi_utils.APIClient")
    async def test_fetch_service_schema_success(self, mock_apiclient):
        """Test successful schema fetching and transformation."""
        # Setup mock APIClient
        mock_client_instance = MagicMock()
        mock_apiclient.return_value = mock_client_instance

        # Mock the response from APIClient.get()
        mock_response = MagicMock()
        mock_response.raise_for_status = MagicMock()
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
        mock_client_instance.get = AsyncMock(return_value=mock_response)

        # Call the function
        service = ServiceInfo(url="http://example.com", name="test_service")
        result = await fetch_service_schema(service)

        # Verify the APIClient was created and get method was called correctly
        mock_apiclient.assert_called_once_with(base_url="http://example.com")
        mock_client_instance.get.assert_called_once_with("/openapi.json", timeout=10)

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
    @patch("app.utils.openapi_utils.APIClient")
    async def test_fetch_service_schema_error(self, mock_apiclient, mock_logger):
        """Test error handling when schema fetching fails."""
        # Setup mock APIClient
        mock_client_instance = MagicMock()
        mock_apiclient.return_value = mock_client_instance
        
        # Mock the get method to raise an exception
        mock_client_instance.get = AsyncMock(side_effect=Exception("Test error"))

        # Call the function
        service = ServiceInfo(url="http://example.com", name="test_service")
        result = await fetch_service_schema(service)

        # Verify logger was called
        mock_logger.error.assert_called_once_with(
            "Error fetching schema for test_service: Test error"
        )

        # Check empty result is returned
        assert result == {"paths": {}, "components": {}, "tags": []}

    @pytest.mark.asyncio
    @patch("app.utils.openapi_utils.APIClient")
    async def test_fetch_service_schema_http_error(self, mock_apiclient):
        """Test error handling when HTTP request fails."""
        # Setup mock APIClient
        mock_client_instance = MagicMock()
        mock_apiclient.return_value = mock_client_instance

        # Mock the response to have a non-200 status code
        mock_response = MagicMock()
        mock_response.raise_for_status.side_effect = Exception("HTTP Error")
        mock_client_instance.get = AsyncMock(return_value=mock_response)

        # Call the function
        service = ServiceInfo(url="http://example.com", name="test_service")
        result = await fetch_service_schema(service)

        # Check empty result is returned on HTTP error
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

    @pytest.mark.asyncio
    @patch("app.utils.openapi_utils.fetch_service_schema")
    async def test_generate_combined_schema_with_empty_service(self, mock_fetch):
        """Test merging when a service returns empty schema."""
        # Setup mock
        service1 = ServiceInfo(url="http://service1.com", name="service1")
        service2 = ServiceInfo(url="http://service2.com", name="service2")

        mock_fetch.side_effect = [
            {
                "paths": {"/path1": {"get": {}}},
                "tags": [{"name": "Service1 API"}],
                "components": {"schemas": {"Schema1": {}}},
            },
            {"paths": {}, "components": {}, "tags": []},  # Empty service response
        ]

        # Call the function
        result = await generate_combined_schema([service1, service2])

        # Verify - should still include service1 data
        assert "/path1" in result["paths"]
        assert "service1_Schema1" in result["components"]["schemas"]
        # Service2 should not contribute anything
        assert "service2_Schema2" not in result["components"]["schemas"]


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

        # Get the OpenAPI JSON
        response = client.get("/openapi.json")
        assert response.status_code == 200

    def test_setup_combined_docs_removes_existing_routes(self):
        """Test that existing docs routes are removed."""
        # Setup app with existing routes
        app = FastAPI()
        
        @app.get("/docs")
        def existing_docs():
            return "existing"
            
        @app.get("/openapi.json")  
        def existing_openapi():
            return {"existing": True}

        services = [ServiceInfo(url="http://service1.com", name="service1")]

        # Mock generate_combined_schema to return a simple schema
        with patch("app.utils.openapi_utils.generate_combined_schema") as mock_generate:
            mock_generate.return_value = {"openapi": "3.0.2", "paths": {}}
            
            # Call the function
            setup_combined_docs(app, services)

        # Test that new routes work
        client = TestClient(app)
        response = client.get("/docs")
        assert response.status_code == 200
        assert "Gateway API - All Services" in response.text
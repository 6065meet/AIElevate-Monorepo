"""Tests for the HTTP client utilities."""

from unittest.mock import Mock, patch

from app.core.config import settings
from app.utils.http_client import (
    create_service_client,
    get_claims_analytics_service_client,
    get_connection_manager_service_client,
    get_data_service_client,
    get_llm_service_client,
    get_workflow_service_client,
)


class TestHttpClient:
    """Test cases for the HTTP client factory functions."""

    @patch("app.utils.http_client.APIClient")
    def test_get_llm_service_client(self, mock_apiclient):
        """Test getting llm service client with correct base URL."""
        # Setup
        mock_client_instance = Mock()
        mock_apiclient.return_value = mock_client_instance
        
        # Call the function
        client = get_llm_service_client()
        
        # Verify
        mock_apiclient.assert_called_once_with(base_url=settings.LLM_SERVICE_URL)
        assert client == mock_client_instance

    @patch("app.utils.http_client.APIClient") 
    def test_get_claims_analytics_service_client(self, mock_apiclient):
        """Test getting claims analytics service client with correct base URL."""
        # Setup
        mock_client_instance = Mock()
        mock_apiclient.return_value = mock_client_instance
        
        # Call the function
        client = get_claims_analytics_service_client()
        
        # Verify
        mock_apiclient.assert_called_once_with(base_url=settings.CLAIMS_ANALYTICS_SERVICE_URL)
        assert client == mock_client_instance

    @patch("app.utils.http_client.APIClient")
    def test_get_connection_manager_service_client(self, mock_apiclient):
        """Test getting connection manager service client with correct base URL."""
        # Setup
        mock_client_instance = Mock()
        mock_apiclient.return_value = mock_client_instance
        
        # Call the function
        client = get_connection_manager_service_client()
        
        # Verify
        mock_apiclient.assert_called_once_with(base_url=settings.CONNECTION_MANAGER_SERVICE_URL)
        assert client == mock_client_instance

    @patch("app.utils.http_client.APIClient")
    def test_get_data_service_client(self, mock_apiclient):
        """Test getting data service client with correct base URL."""
        # Setup
        mock_client_instance = Mock()
        mock_apiclient.return_value = mock_client_instance
        
        # Call the function
        client = get_data_service_client()
        
        # Verify
        mock_apiclient.assert_called_once_with(base_url=settings.DATA_SERVICE_URL)
        assert client == mock_client_instance

    @patch("app.utils.http_client.APIClient")
    def test_get_workflow_service_client(self, mock_apiclient):
        """Test getting workflow service client with correct base URL."""
        # Setup
        mock_client_instance = Mock()
        mock_apiclient.return_value = mock_client_instance
        
        # Call the function
        client = get_workflow_service_client()
        
        # Verify
        mock_apiclient.assert_called_once_with(base_url=settings.WORKFLOW_SERVICE_URL)
        assert client == mock_client_instance

    @patch("app.utils.http_client.APIClient")
    def test_create_service_client_with_base_url(self, mock_apiclient):
        """Test creating a generic service client with provided base URL."""
        # Setup
        mock_client_instance = Mock()
        mock_apiclient.return_value = mock_client_instance
        test_base_url = "https://custom-service.example.com"
        
        # Call the function
        client = create_service_client(test_base_url)
        
        # Verify
        mock_apiclient.assert_called_once_with(base_url=test_base_url)
        assert client == mock_client_instance

    @patch("app.utils.http_client.APIClient")
    def test_create_service_client_with_trailing_slash(self, mock_apiclient):
        """Test that base URL trailing slashes are handled properly."""
        # Setup
        mock_client_instance = Mock()
        mock_apiclient.return_value = mock_client_instance
        test_base_url = "https://custom-service.example.com/"
        
        # Call the function
        client = create_service_client(test_base_url)
        
        # Verify - APIClient should handle the trailing slash internally
        mock_apiclient.assert_called_once_with(base_url=test_base_url)
        assert client == mock_client_instance

    def test_all_functions_return_apiclient_instance(self):
        """Test that all factory functions return APIClient instances."""
        # We'll patch APIClient to return a mock, but verify the interface
        with patch("app.utils.http_client.APIClient") as mock_apiclient:
            mock_instance = Mock()
            mock_apiclient.return_value = mock_instance
            
            # Test each function
            llm_client = get_llm_service_client()
            claims_client = get_claims_analytics_service_client()
            connection_client = get_connection_manager_service_client()
            data_client = get_data_service_client()
            workflow_client = get_workflow_service_client()
            custom_client = create_service_client("https://test.com")
            
            # All should return the same mock instance in this test
            assert llm_client == mock_instance
            assert claims_client == mock_instance  
            assert connection_client == mock_instance
            assert data_client == mock_instance
            assert workflow_client == mock_instance
            assert custom_client == mock_instance
            
            # Verify APIClient was called 6 times with different base URLs
            assert mock_apiclient.call_count == 6

    @patch("app.utils.http_client.settings")
    @patch("app.utils.http_client.APIClient")
    def test_service_urls_from_settings(self, mock_apiclient, mock_settings):
        """Test that service URLs are taken from settings."""
        # Setup mock settings with the actual setting names from your config
        mock_settings.LLM_SERVICE_URL = "https://llm-test.example.com"
        mock_settings.CLAIMS_ANALYTICS_SERVICE_URL = "https://claims-test.example.com" 
        mock_settings.CONNECTION_MANAGER_SERVICE_URL = "https://connection-test.example.com"
        mock_settings.DATA_SERVICE_URL = "https://data-test.example.com"
        mock_settings.WORKFLOW_SERVICE_URL = "https://workflow-test.example.com"
        
        mock_client_instance = Mock()
        mock_apiclient.return_value = mock_client_instance
        
        # Call functions
        get_llm_service_client()
        get_claims_analytics_service_client()
        get_connection_manager_service_client()
        get_data_service_client()
        get_workflow_service_client()
        
        # Verify APIClient was called with URLs from settings
        calls = mock_apiclient.call_args_list
        assert calls[0][1]['base_url'] == "https://llm-test.example.com"
        assert calls[1][1]['base_url'] == "https://claims-test.example.com"
        assert calls[2][1]['base_url'] == "https://connection-test.example.com"
        assert calls[3][1]['base_url'] == "https://data-test.example.com"
        assert calls[4][1]['base_url'] == "https://workflow-test.example.com"

    @patch("app.utils.http_client.APIClient")
    def test_create_service_client_different_urls(self, mock_apiclient):
        """Test create_service_client with various URL formats."""
        mock_client_instance = Mock()
        mock_apiclient.return_value = mock_client_instance
        
        test_urls = [
            "https://service1.com",
            "http://localhost:8000",
            "https://api.example.com/v1",
            "https://sub.domain.co.uk/api"
        ]
        
        for url in test_urls:
            with patch("app.utils.http_client.APIClient") as mock_client:
                mock_client.return_value = Mock()
                _ = create_service_client(url)
                mock_client.assert_called_once_with(base_url=url)
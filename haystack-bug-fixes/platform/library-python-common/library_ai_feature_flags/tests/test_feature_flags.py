from unittest.mock import Mock, patch
from library_ai_feature_flags.feature_flags import FeatureFlagService 


class TestFeatureFlagService:
    def test_init_with_sdk_key(self):
        """Test initialization with SDK key."""
        with patch('library_ai_feature_flags.feature_flags.LDClient') as mock_ld_client:
            mock_client_instance = Mock()
            mock_ld_client.return_value = mock_client_instance
            
            service = FeatureFlagService(sdk_key="sdk-test-key", environment="testing")
            
            assert service._sdk_key == "sdk-test-key"
            assert service._environment == "testing"
            assert service.is_initialized is True
            mock_ld_client.assert_called_once()
    
    def test_init_without_sdk_key(self):
        """Test initialization without SDK key."""
        service = FeatureFlagService(sdk_key=None, environment="development")
        
        assert service._sdk_key is None
        assert service._environment == "development"
        assert service.is_initialized is False
    
    def test_is_enabled_with_client(self):
        """Test is_enabled when client is available."""
        with patch('library_ai_feature_flags.feature_flags.LDClient') as mock_ld_client:
            mock_client_instance = Mock()
            mock_client_instance.variation.return_value = True
            mock_ld_client.return_value = mock_client_instance
            
            service = FeatureFlagService(sdk_key="sdk-test-key", environment="testing")
            result = service.is_enabled("test-flag", False)
            
            assert result is True
            mock_client_instance.variation.assert_called_once()
    
    def test_is_enabled_without_client(self):
        """Test is_enabled when client is not available."""
        service = FeatureFlagService(sdk_key=None, environment="development")
        result = service.is_enabled("test-flag", False)
        
        assert result is False
    
    def test_is_enabled_with_exception(self):
        """Test is_enabled when client raises exception."""
        with patch('library_ai_feature_flags.feature_flags.LDClient') as mock_ld_client:
            mock_client_instance = Mock()
            mock_client_instance.variation.side_effect = Exception("Test error")
            mock_ld_client.return_value = mock_client_instance
            
            service = FeatureFlagService(sdk_key="sdk-test-key", environment="testing")
            result = service.is_enabled("test-flag", False)
            
            assert result is False
    
    def test_get_variation_detail_with_client(self):
        """Test get_variation_detail when client is available."""
        with patch('library_ai_feature_flags.feature_flags.LDClient') as mock_ld_client:
            mock_client_instance = Mock()
            mock_detail = Mock()
            mock_detail.value = True
            mock_detail.variation_index = 0
            mock_detail.reason = {"kind": "FALLTHROUGH"}
            mock_client_instance.variation_detail.return_value = mock_detail
            mock_ld_client.return_value = mock_client_instance
            
            service = FeatureFlagService(sdk_key="sdk-test-key", environment="testing")
            result = service.get_variation_detail("test-flag", False)
            
            assert result["value"] is True
            assert result["variation_index"] == 0
            assert result["reason"] == {"kind": "FALLTHROUGH"}
            mock_client_instance.variation_detail.assert_called_once()
    
    def test_get_variation_detail_without_client(self):
        """Test get_variation_detail when client is not available."""
        service = FeatureFlagService(sdk_key=None, environment="development")
        result = service.get_variation_detail("test-flag", False)
        
        assert result["value"] is False
        assert result["reason"]["kind"] == "ERROR"
    
    def test_close_with_client(self):
        """Test close when client is available."""
        with patch('library_ai_feature_flags.feature_flags.LDClient') as mock_ld_client:
            mock_client_instance = Mock()
            mock_ld_client.return_value = mock_client_instance
            
            service = FeatureFlagService(sdk_key="sdk-test-key", environment="testing")
            service.close()
            
            mock_client_instance.close.assert_called_once()
    
    def test_close_without_client(self):
        """Test close when client is not available."""
        service = FeatureFlagService(sdk_key=None, environment="development")
        service.close()  # Should not raise any exception
    
    def test_environment_property(self):
        """Test environment property."""
        service = FeatureFlagService(sdk_key=None, environment="staging")
        assert service.environment == "staging"
    
    def test_is_initialized_property(self):
        """Test is_initialized property."""
        service_with_client = FeatureFlagService(sdk_key="sdk-test", environment="testing")
        service_without_client = FeatureFlagService(sdk_key=None, environment="testing")
        
        assert service_with_client.is_initialized is True
        assert service_without_client.is_initialized is False
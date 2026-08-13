"""Tests for Elasticsearch AKV manager utility."""

from unittest.mock import MagicMock, patch

import pytest

from app.utils.elastic_akv_manager import (
    ElasticAKVConnectionManager,
    ElasticConnectionSettings,
    ElasticSecretNames,
)


class TestElasticSecretNames:
    """Test the ElasticSecretNames dataclass."""

    def test_default_secret_names(self):
        """Test default secret names."""
        secrets = ElasticSecretNames()
        assert secrets.url == "es-url"
        assert secrets.user == "es-user"
        assert secrets.password == "es-password"
        assert secrets.http_ca == "es-http-ca"

    def test_custom_secret_names(self):
        """Test creating custom secret names."""
        secrets = ElasticSecretNames(
            url="custom-url",
            user="custom-user",
            password="custom-pass",
            http_ca="custom-ca",
        )
        assert secrets.url == "custom-url"
        assert secrets.user == "custom-user"


class TestElasticConnectionSettings:
    """Test the ElasticConnectionSettings dataclass."""

    def test_basic_settings(self):
        """Test creating basic connection settings."""
        settings = ElasticConnectionSettings(url="https://localhost:9200")
        assert settings.url == "https://localhost:9200"
        assert settings.basic_auth is None
        assert settings.ca_certs is None

    def test_settings_with_auth(self):
        """Test creating settings with authentication."""
        settings = ElasticConnectionSettings(
            url="https://localhost:9200",
            basic_auth=("user", "pass"),
        )
        assert settings.basic_auth == ("user", "pass")

    def test_settings_with_ca_certs(self):
        """Test creating settings with CA certificates."""
        settings = ElasticConnectionSettings(
            url="https://localhost:9200",
            ca_certs="/path/to/ca.pem",
        )
        assert settings.ca_certs == "/path/to/ca.pem"


class TestElasticAKVConnectionManager:
    """Test the ElasticAKVConnectionManager class."""

    def test_initialization_defaults(self):
        """Test manager initialization with defaults."""
        with patch("app.utils.elastic_akv_manager.AKVManager"):
            manager = ElasticAKVConnectionManager()
            assert manager is not None
            assert hasattr(manager, "_settings")
            assert hasattr(manager, "_stores")
            assert hasattr(manager, "_cert_dir")

    def test_initialization_with_custom_values(self):
        """Test manager initialization with custom values."""
        with patch("app.utils.elastic_akv_manager.AKVManager") as mock_akv:
            custom_secrets = ElasticSecretNames(url="custom-url")
            manager = ElasticAKVConnectionManager(
                akv_manager=mock_akv,
                secret_names=custom_secrets,
                service_name="custom-service",
            )
            assert manager._secrets == custom_secrets

    def test_looks_like_pem(self):
        """Test PEM detection."""
        with patch("app.utils.elastic_akv_manager.AKVManager"):
            manager = ElasticAKVConnectionManager()

            pem_content = "-----BEGIN CERTIFICATE-----\ntest\n-----END CERTIFICATE-----"
            assert manager._looks_like_pem(pem_content)

            non_pem = "just regular text"
            assert not manager._looks_like_pem(non_pem)

    def test_looks_like_pem_partial(self):
        """Test PEM detection with incomplete content."""
        with patch("app.utils.elastic_akv_manager.AKVManager"):
            manager = ElasticAKVConnectionManager()

            incomplete_pem = "-----BEGIN CERTIFICATE-----"
            assert not manager._looks_like_pem(incomplete_pem)

    def test_materialize_ca_certs_none(self):
        """Test materializing None CA certs."""
        with patch("app.utils.elastic_akv_manager.AKVManager"):
            manager = ElasticAKVConnectionManager()
            result = manager._materialize_ca_certs(None)
            assert result is None

    def test_materialize_ca_certs_empty_string(self):
        """Test materializing empty string CA certs."""
        with patch("app.utils.elastic_akv_manager.AKVManager"):
            manager = ElasticAKVConnectionManager()
            result = manager._materialize_ca_certs("")
            assert result is None

    def test_materialize_ca_certs_file_path(self):
        """Test materializing file path (non-PEM)."""
        with patch("app.utils.elastic_akv_manager.AKVManager"):
            manager = ElasticAKVConnectionManager()
            file_path = "/path/to/ca.pem"
            result = manager._materialize_ca_certs(file_path)
            assert result == file_path

    @patch("app.utils.elastic_akv_manager.AKVManager")
    def test_load_settings_success(self, mock_akv_class):
        """Test loading settings from AKV."""
        mock_akv = MagicMock()
        mock_akv.get_value.side_effect = lambda key, use_cache=True: {
            "es-url": "https://localhost:9200",
            "es-user": "elastic",
            "es-password": "password",
            "es-http-ca": "/path/to/ca.pem",
        }.get(key)

        manager = ElasticAKVConnectionManager(akv_manager=mock_akv)
        settings = manager.load_settings()

        assert settings.url == "https://localhost:9200"
        assert settings.basic_auth == ("elastic", "password")

    @patch("app.utils.elastic_akv_manager.AKVManager")
    def test_load_settings_missing_url(self, mock_akv_class):
        """Test that loading settings raises error when URL is missing."""
        mock_akv = MagicMock()
        mock_akv.get_value.return_value = None

        manager = ElasticAKVConnectionManager(akv_manager=mock_akv)
        with pytest.raises(RuntimeError, match="URL is missing"):
            manager.load_settings()

    @patch("app.utils.elastic_akv_manager.AKVManager")
    def test_get_document_store_first_call(self, mock_akv_class):
        """Test getting document store creates new instance."""
        mock_akv = MagicMock()
        mock_akv.get_value.side_effect = lambda key, use_cache=True: {
            "es-url": "https://localhost:9200",
            "es-user": "elastic",
            "es-password": "password",
        }.get(key)

        with patch(
            "app.utils.elastic_akv_manager.ElasticsearchDocumentStore"
        ) as mock_store_class:
            mock_store = MagicMock()
            mock_store_class.return_value = mock_store

            manager = ElasticAKVConnectionManager(akv_manager=mock_akv)
            result = manager.get_document_store("test_index")

            # Verify that basic_auth was passed to ElasticsearchDocumentStore
            call_kwargs = mock_store_class.call_args[1]
            assert call_kwargs["basic_auth"] == ("elastic", "password")
            assert result is mock_store

    @patch("app.utils.elastic_akv_manager.AKVManager")
    def test_get_document_store_caching(self, mock_akv_class):
        """Test that document stores are cached."""
        mock_akv = MagicMock()
        mock_akv.get_value.side_effect = lambda key, use_cache=True: {
            "es-url": "https://localhost:9200",
        }.get(key)

        with patch(
            "app.utils.elastic_akv_manager.ElasticsearchDocumentStore"
        ) as mock_store_class:
            mock_store = MagicMock()
            mock_store_class.return_value = mock_store

            manager = ElasticAKVConnectionManager(akv_manager=mock_akv)

            # First call
            result1 = manager.get_document_store("test_index")
            # Second call
            result2 = manager.get_document_store("test_index")

            # Should be the same instance
            assert result1 is result2

    @patch("app.utils.elastic_akv_manager.AKVManager")
    def test_get_document_store_with_extra_kwargs(self, mock_akv_class):
        """Test getting document store with extra kwargs."""
        mock_akv = MagicMock()
        mock_akv.get_value.side_effect = lambda key, use_cache=True: {
            "es-url": "https://localhost:9200",
        }.get(key)

        with patch(
            "app.utils.elastic_akv_manager.ElasticsearchDocumentStore"
        ) as mock_store_class:
            mock_store = MagicMock()
            mock_store_class.return_value = mock_store

            manager = ElasticAKVConnectionManager(akv_manager=mock_akv)
            result = manager.get_document_store(
                "test_index", embedding_dim=768, similarity="cosine"
            )

            assert result is mock_store


class TestElasticAKVManagerSingleton:
    """Test the elastic_akv_manager singleton."""

    def test_singleton_exists(self):
        """Test that the singleton instance exists."""
        from app.utils.elastic_akv_manager import elastic_akv_manager

        assert elastic_akv_manager is not None
        assert isinstance(elastic_akv_manager, ElasticAKVConnectionManager)

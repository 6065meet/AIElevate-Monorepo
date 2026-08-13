"""Test configuration module."""

from app.core.config import settings


def test_settings_loaded():
    """Test that settings are loaded correctly."""
    assert settings.service_name == "service-sre-virgo-data"
    assert settings.postgres_port == 5432
    assert isinstance(settings.api_keys_list, list)


def test_database_url_construction():
    """Test that database URL is constructed correctly."""
    assert "postgresql+asyncpg://" in settings.database_url
    assert settings.postgres_database in settings.database_url


def test_sync_database_url():
    """Test sync database URL for Alembic."""
    assert "postgresql://" in settings.sync_database_url
    assert "asyncpg" not in settings.sync_database_url


def test_api_keys_parsing():
    """Test API keys are parsed from comma-separated string."""
    keys = settings.api_keys_list
    assert len(keys) > 0
    assert all(isinstance(k, str) for k in keys)

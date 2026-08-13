"""Test configuration module."""

from app.core.config import settings


def test_settings_load():
    """Verify settings can be loaded."""
    assert settings.SERVICE_NAME == "service-ai-relational-data"

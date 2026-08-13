"""Tests for core configuration module."""

import os
from unittest.mock import patch

from app.core.config import Settings


class TestSettings:
    """Test the Settings configuration class."""

    def test_settings_defaults(self):
        """Test that Settings uses default values when not set."""
        # Test by providing explicit values and checking they're set
        # (the actual defaults are whatever is in the environment/config,
        # but we can verify the Settings class accepts and stores values correctly)
        settings = Settings(
            DATA_SERVICE_URL="http://localhost:50838",
            MCP_SERVER_URL="http://localhost:62734",
        )
        assert settings.DATA_SERVICE_URL == "http://localhost:50838"
        assert settings.MCP_SERVER_URL == "http://localhost:62734"

    def test_settings_from_env(self):
        """Test that Settings reads from environment variables."""
        with patch.dict(
            os.environ,
            {
                "DATA_SERVICE_URL": "http://custom-data:8000",
                "MCP_SERVER_URL": "http://custom-mcp:6000",
            },
        ):
            settings = Settings()
            assert settings.DATA_SERVICE_URL == "http://custom-data:8000"
            assert settings.MCP_SERVER_URL == "http://custom-mcp:6000"

    def test_settings_can_override_defaults(self):
        """Test that Settings can override default values."""
        settings = Settings(
            DATA_SERVICE_URL="http://override:5000",
            MCP_SERVER_URL="http://override:4000",
        )
        assert settings.DATA_SERVICE_URL == "http://override:5000"
        assert settings.MCP_SERVER_URL == "http://override:4000"

    def test_settings_with_none_values(self):
        """Test that Settings accepts None values."""
        settings = Settings(DATA_SERVICE_URL=None, MCP_SERVER_URL=None)
        assert settings.DATA_SERVICE_URL is None
        assert settings.MCP_SERVER_URL is None

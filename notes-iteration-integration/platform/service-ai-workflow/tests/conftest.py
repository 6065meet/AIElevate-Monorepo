"""Shared pytest fixtures and configuration."""

import os
from unittest.mock import MagicMock

import pytest

from app.core.config import Settings

# Set CHAT_OPENAI_API_KEY environment variable before tests run
os.environ.setdefault("CHAT_OPENAI_API_KEY", "test-key-12345")


@pytest.fixture
def mock_settings():
    """Provide mock application settings."""
    return Settings(
        DATA_SERVICE_URL="http://test-data:9000",
        MCP_SERVER_URL="http://test-mcp:7000",
        CHAT_OPENAI_API_KEY="test-key-12345",
    )


@pytest.fixture
def mock_es_client():
    """Provide a mock Elasticsearch client."""
    mock = MagicMock()
    mock.search = MagicMock(return_value={"hits": {"hits": []}})
    return mock


@pytest.fixture
def mock_document_store():
    """Provide a mock Elasticsearch document store."""
    mock = MagicMock()
    mock.client = MagicMock()
    mock.client.search = MagicMock(return_value={"hits": {"hits": []}})
    return mock

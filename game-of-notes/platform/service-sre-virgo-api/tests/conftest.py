"""Test fixtures and configuration."""

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client():
    """Create test client."""
    return TestClient(app)


@pytest.fixture
def api_key_headers():
    """Return valid API key headers for testing."""
    return {"X-API-Key": "dev-key-1"}


@pytest.fixture
def super_admin_headers():
    """Return super admin API key headers for testing."""
    return {"X-API-Key": "super-admin-dev-key"}

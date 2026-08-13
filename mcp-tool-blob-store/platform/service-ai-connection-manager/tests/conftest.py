"""Fixtures for testing."""

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def test_client():
    """Fixture to create a test client for the FastAPI app."""
    return TestClient(app)

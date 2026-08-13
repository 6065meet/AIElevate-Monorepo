"""Pytest configuration for test fixtures and mocks."""

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def test_client() -> TestClient:
    """Create a FastAPI test client."""
    return TestClient(app)

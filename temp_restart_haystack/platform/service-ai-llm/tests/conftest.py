"""Pytest configuration for test fixtures and mocks."""

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture()
def test_client() -> TestClient:
    """Create a FastAPI test client."""
    with TestClient(app) as client:
        yield client

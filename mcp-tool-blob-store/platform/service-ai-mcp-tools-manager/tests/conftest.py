"""Common fixtures for tests."""

import pytest
from fastapi.testclient import TestClient


@pytest.fixture(scope="module")
def test_client():
    """Fixture for FastAPI test client."""
    from app.main import app

    yield TestClient(app)

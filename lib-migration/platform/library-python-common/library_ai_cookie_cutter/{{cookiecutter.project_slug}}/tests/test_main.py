"""Unit tests for FastAPI application endpoints."""

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client():
    """Create a test client for the FastAPI application."""
    return TestClient(app)


def test_read_root(client):
    """Test the root endpoint to ensure it returns the expected response."""
    response = client.get("/")
    assert response.status_code == 200
    assert response.json() == {"status": "Healthy"}


def test_health_check(client):
    """Test the health check endpoint to ensure it returns the expected response."""
    response = client.get("/")
    assert response.status_code == 200
    assert response.json() == {"status": "Healthy"}


# TODO: Add more tests when implementing actual endpoints
# def test_read_item(client):
#     """Test retrieving an item by ID with an optional query parameter."""
#     response = client.get("/items/42?q=test")
#     assert response.status_code == 200
#     assert response.json() == {"item_id": 42, "q": "test"}

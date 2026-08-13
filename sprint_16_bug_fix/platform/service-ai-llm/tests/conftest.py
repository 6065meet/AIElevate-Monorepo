"""Pytest configuration for test fixtures and mocks."""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.managers.gpt import GPTManager
from app.services.gpt import GPTServiceClient
from app.services.mcp import MCPServiceClient


@pytest.fixture(scope="module")
def test_client() -> TestClient:
    """Create a FastAPI test client."""
    return TestClient(app)


@pytest.fixture
def mcp_service():
    """Fixture for MCPServiceClient."""
    return MCPServiceClient(mcp_url="http://mock-mcp")


@pytest.fixture
def gpt_service():
    """Provide a GPTServiceClient fixture."""
    return GPTServiceClient(
        api_key="fake-key",
        endpoint="http://fake-endpoint",
        model_name="gpt-test",
        temperature=0.7,
        max_tokens=512,
    )


@pytest.fixture
def gpt_manager():
    """Provide a GPTManager fixture."""
    return GPTManager()

"""Common fixtures for tests."""

from datetime import datetime

import pytest
from fastapi.testclient import TestClient


@pytest.fixture(scope="module")
def test_client():
    """Fixture for FastAPI test client."""
    from app.main import app

    yield TestClient(app)

    app.dependency_overrides.clear()


@pytest.fixture
def sample_timestamp():
    """Return Common timestamp for test data."""
    return datetime.now().isoformat()


@pytest.fixture
def sample_audit_log_data(sample_timestamp):
    """Sample audit log entries."""
    return [
        {
            "claim_id": "123",
            "action_taken": "approved",
            "confidence_score": 0.95,
            "timestamp": sample_timestamp,
        },
        {
            "claim_id": "456",
            "action_taken": "rejected",
            "confidence_score": 0.75,
            "timestamp": sample_timestamp,
        },
    ]


@pytest.fixture
def sample_setting_data(sample_timestamp):
    """Sample system setting data."""
    return {
        "id": "123",
        "api_connection": "https://billing.example.com",
        "username": "admin",
        "password": "secure123",
        "type": "Billing System",
        "last_updated": sample_timestamp,
    }


@pytest.fixture
def sample_workflow_data():
    """Sample workflow data for testing."""
    return {
        "id": "123",
        "name": "Test Workflow",
        "description": "A test workflow description",
        "created_at": "2025-03-12T15:07:00Z",
        "updated_at": "2025-03-12T15:07:00Z",
    }

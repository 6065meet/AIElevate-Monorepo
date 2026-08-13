"""Fixtures for Unit Tests."""

import logging
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models.common_mistakes import CommonMistakesResponse, Mistake
from app.services.common_mistake_manager import CommonMistakeManager
from app.services.denied_claims_manager import DeniedClaimsManager
from app.services.digest_manager import DigestManager
from app.services.statistics_manager import StatisticsManager


@pytest.fixture(scope="module")
def test_client():
    """FastAPI test client."""
    return TestClient(app)


@pytest.fixture
def capture_log_messages(caplog):
    """Fixture to capture log messages."""
    caplog.set_level(logging.INFO)
    return caplog


@pytest.fixture
def mock_common_mistake_manager(mocker, capture_log_messages):
    """Mock the CommonMistakeManager methods globally for tests, including logging."""
    mock_manager = AsyncMock(spec=CommonMistakeManager)

    mock_manager.get_common_mistakes.return_value = CommonMistakesResponse(
        common_mistakes=[
            Mistake(
                mistake_category="Data Entry",
                mistake_description="Incorrect patient ID entered.",
                occurrence_count=23,
                example_claim_id="A12345",
            ),
            Mistake(
                mistake_category="Billing Error",
                mistake_description="Incorrect insurance code.",
                occurrence_count=15,
                example_claim_id="B67890",
            ),
        ],
        last_updated="2024-03-06T12:34:56Z",
    )

    # Patch the `cm_manager` instance directly in the route file
    mocker.patch("app.api.v1.endpoints.common_mistakes.cm_manager", mock_manager)

    return mock_manager


@pytest.fixture
def mock_denied_claims_manager(mocker, capture_log_messages):
    """Mock the DeniedClaimsManager class and its logging."""
    mock_manager = MagicMock(spec=DeniedClaimsManager)
    mock_manager.get_denied_claims.return_value = {
        "cost_to_collection": 12.5,
        "revenue_collection_rate": 87.2,
        "accounts_receivable": 500000,
        "last_updated": "2025-03-03T12:00:00Z",
    }

    # Patch the instance where it is used
    mocker.patch("app.api.v1.endpoints.denied_claims.dc_manager", mock_manager)

    return mock_manager


@pytest.fixture
def mock_digest_manager(mocker, capture_log_messages):
    """Mock the DigestManager class and its logging."""
    mock_manager = MagicMock(spec=DigestManager)
    mock_manager.get_digest.return_value = {
        "revenue_kpis": {
            "cost_to_collection": 12.5,
            "revenue_collection_rate": 87.2,
            "accounts_receivable": 500000,
        },
        "claim_statistics": {
            "denied_claims": 120,
            "denied_claims_fixed": 50,
            "denied_claims_resubmitted": 45,
        },
        "platform_performance": {
            "ai_predictions": 200,
            "common_mistakes_detected": 23,
        },
        "last_updated": "2025-03-03T12:00:00Z",
    }

    # Patch the instance where it is used
    mocker.patch("app.api.v1.endpoints.digest.digest_manager", mock_manager)

    return mock_manager


@pytest.fixture
def mock_statistics_manager(mocker, capture_log_messages):
    """Mock the StatisticsManager class and its logging."""
    mock_manager = MagicMock(spec=StatisticsManager)
    mock_manager.get_statistics.return_value = {
        "denied_claims": 120,
        "coding_denied_claims": 75,
        "denied_claims_fixed": 50,
        "denied_claims_resubmitted": 45,
        "ai_predictions": 200,
        "last_updated": "2025-03-03T12:00:00Z",
    }

    # Patch the instance where it is used
    mocker.patch("app.api.v1.endpoints.statistics.statistics_manager", mock_manager)

    return mock_manager

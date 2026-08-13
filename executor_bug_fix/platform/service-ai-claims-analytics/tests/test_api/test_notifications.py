"""Unit tests for the notification-related API endpoints."""

from datetime import datetime
from unittest.mock import patch

from fastapi import status

from app.models.daily_digest import DailyDigestResponse

# Sample mock data for the response
MOCK_DIGEST_DATA = {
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


def test_get_daily_digest_success(test_client):
    """Test that the daily digest endpoint returns the correct response."""
    with patch(
        "app.services.digest_manager.DigestManager.get_digest",
        return_value=MOCK_DIGEST_DATA,
    ):
        response = test_client.get("/api/v1/notifications/daily-digest")

    assert response.status_code == status.HTTP_200_OK

    # Validate response structure using Pydantic
    validated_data = DailyDigestResponse(**response.json())

    # Assertions
    assert validated_data.revenue_kpis.cost_to_collection == 12.5
    assert validated_data.claim_statistics.denied_claims == 120
    assert validated_data.platform_performance.ai_predictions == 200
    assert isinstance(validated_data.last_updated, datetime)


def test_get_daily_digest_failure(test_client):
    """Test that an exception in the digest manager raises a 500 error."""
    with patch(
        "app.services.digest_manager.DigestManager.get_digest",
        side_effect=Exception("Database Error"),
    ):
        response = test_client.get("/api/v1/notifications/daily-digest")

    assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
    assert response.json() == {"detail": "Database Error"}

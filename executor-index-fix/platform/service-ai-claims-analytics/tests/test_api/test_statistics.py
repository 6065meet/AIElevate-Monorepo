"""Unit tests for the statistics-related API endpoints."""

from datetime import datetime
from unittest.mock import patch

from fastapi import status

from app.models.statistics import StatisticsResponse

# Sample mock data for the response
MOCK_STATISTICS_DATA = {
    "denied_claims": 120,
    "coding_denied_claims": 75,
    "denied_claims_fixed": 50,
    "denied_claims_resubmitted": 45,
    "ai_predictions": 200,
    "last_updated": "2025-03-03T12:00:00Z",
}


def test_get_statistics_success(test_client):
    """Test that the statistics endpoint returns the correct response."""
    with patch(
        "app.services.statistics_manager.StatisticsManager.get_statistics",
        return_value=MOCK_STATISTICS_DATA,
    ):
        response = test_client.get("/api/v1/statistics")

    assert response.status_code == status.HTTP_200_OK

    # Validate response structure using Pydantic
    validated_data = StatisticsResponse(**response.json())

    # Assertions
    assert validated_data.denied_claims == 120
    assert validated_data.coding_denied_claims == 75
    assert validated_data.denied_claims_fixed == 50
    assert validated_data.denied_claims_resubmitted == 45
    assert isinstance(validated_data.last_updated, datetime)


def test_get_statistics_failure(test_client):
    """Test that an exception in the statistics manager raises a 500 error."""
    with patch(
        "app.services.statistics_manager.StatisticsManager.get_statistics",
        side_effect=Exception("Database Error"),
    ):
        response = test_client.get("/api/v1/statistics")

    assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
    assert response.json() == {"detail": "Database Error"}

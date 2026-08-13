"""Unit tests for the common mistakes-related API endpoints."""

from datetime import datetime
from unittest.mock import patch

from fastapi import status

from app.models.common_mistakes import CommonMistakesResponse

# Sample mock data aligned with current model
MOCK_COMMON_MISTAKES_DATA = {
    "common_mistakes": [
        {
            "mistake_category": "Billing",
            "mistake_description": "Incorrect billing code",
            "occurrence_count": 10,
            "example_claim_id": "claim_123",
        },
        {
            "mistake_category": "Documentation",
            "mistake_description": "Missing documentation",
            "occurrence_count": 5,
            "example_claim_id": "claim_456",
        },
    ],
    "last_updated": "2025-03-07T12:00:00Z",
}


def test_get_common_mistakes_success(test_client):
    """Test that the common mistakes endpoint returns the correct response."""
    with patch(
        "app.services.common_mistake_manager.CommonMistakeManager.get_common_mistakes",
        return_value=MOCK_COMMON_MISTAKES_DATA,
    ):
        response = test_client.get("/api/v1/common-mistakes")

    assert response.status_code == status.HTTP_200_OK

    # Validate response structure using current model
    validated_data = CommonMistakesResponse(**response.json())

    # Updated assertions for current fields
    assert len(validated_data.common_mistakes) == 2
    assert isinstance(validated_data.last_updated, datetime)

    # Validate first mistake
    first_mistake = validated_data.common_mistakes[0]
    assert first_mistake.mistake_category == "Billing"
    assert first_mistake.mistake_description == "Incorrect billing code"
    assert first_mistake.occurrence_count == 10
    assert first_mistake.example_claim_id == "claim_123"

    # Validate second mistake
    second_mistake = validated_data.common_mistakes[1]
    assert second_mistake.mistake_category == "Documentation"
    assert second_mistake.mistake_description == "Missing documentation"
    assert second_mistake.occurrence_count == 5
    assert second_mistake.example_claim_id == "claim_456"


def test_get_common_mistakes_failure(test_client):
    """Test that an exception in the common mistakes manager raises a 500 error."""
    with patch(
        "app.services.common_mistake_manager.CommonMistakeManager.get_common_mistakes",
        side_effect=RuntimeError("Data processing failed"),
    ):
        response = test_client.get("/api/v1/common-mistakes")

    assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
    assert "Error fetching common mistakes" in response.json()["detail"]

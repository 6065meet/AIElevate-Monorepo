"""Unit tests for the denied claims-related API endpoints."""

from datetime import datetime
from unittest.mock import patch

from fastapi import status

from app.models.denied_claims import DeniedClaimsResponse

# Sample mock data aligned with current model
MOCK_DENIED_CLAIMS_DATA = {
    "total_revenue_recovered": 15000.0,
    "denied_claims": 25,
    "denied_claims_fixed": 15,
    "denied_claims_resubmitted": 10,
    "last_updated": "2025-03-07T12:00:00Z",
}


def test_get_denied_claims_success(test_client):
    """Test that the denied claims endpoint returns the correct response."""
    with patch(
        "app.services.denied_claims_manager.DeniedClaimsManager.get_denied_claims",
        return_value=MOCK_DENIED_CLAIMS_DATA,
    ):
        # Add trailing slash to match endpoint routing
        response = test_client.get("/api/v1/denied-claims/")

    assert response.status_code == status.HTTP_200_OK

    # Validate response structure using current model
    validated_data = DeniedClaimsResponse(**response.json())

    # Updated assertions for current fields
    assert validated_data.total_revenue_recovered == 15000.0
    assert validated_data.denied_claims == 25
    assert validated_data.denied_claims_fixed == 15
    assert validated_data.denied_claims_resubmitted == 10
    assert isinstance(validated_data.last_updated, datetime)


def test_get_denied_claims_failure(test_client):
    """Test that an exception in the denied claims manager raises a 500 error."""
    with patch(
        "app.services.denied_claims_manager.DeniedClaimsManager.get_denied_claims",
        side_effect=RuntimeError("Data processing failed"),
    ):
        response = test_client.get("/api/v1/denied-claims/")

    assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
    assert "Data processing failed" in response.json()["detail"]

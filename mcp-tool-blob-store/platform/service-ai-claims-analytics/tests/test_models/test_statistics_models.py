"""Unit tests for the Statistics models."""

from datetime import datetime

import pytest
from pydantic import ValidationError

from app.models.statistics import StatisticsResponse

# Sample valid data
valid_data = {
    "denied_claims": 200,
    "coding_denied_claims": 80,
    "denied_claims_fixed": 50,
    "denied_claims_resubmitted": 45,
    "ai_predictions": 300,
    "last_updated": "2025-03-03T12:00:00Z",
}


# Test StatisticsResponse Model
def test_statistics_response_valid():
    """Test valid StatisticsResponse model instantiation."""
    stats = StatisticsResponse(**valid_data)
    assert stats.denied_claims == 200
    assert stats.coding_denied_claims == 80
    assert stats.denied_claims_fixed == 50
    assert stats.denied_claims_resubmitted == 45
    assert stats.ai_predictions == 300
    assert isinstance(stats.last_updated, datetime)


def test_statistics_response_invalid_denied_claims():
    """Test invalid instantiation with incorrect denied_claims data type."""
    invalid_data = valid_data.copy()
    invalid_data["denied_claims"] = "invalid"
    with pytest.raises(ValidationError):
        StatisticsResponse(**invalid_data)


def test_statistics_response_invalid_coding_denied_claims():
    """Test invalid instantiation with incorrect coding_denied_claims data type."""
    invalid_data = valid_data.copy()
    invalid_data["coding_denied_claims"] = "invalid"
    with pytest.raises(ValidationError):
        StatisticsResponse(**invalid_data)


def test_statistics_response_invalid_denied_claims_fixed():
    """Test invalid instantiation with incorrect denied_claims_fixed data type."""
    invalid_data = valid_data.copy()
    invalid_data["denied_claims_fixed"] = "invalid"
    with pytest.raises(ValidationError):
        StatisticsResponse(**invalid_data)


def test_statistics_response_invalid_denied_claims_resubmitted():
    """Test invalid instantiation with incorrect denied_claims_resubmitted data type."""
    invalid_data = valid_data.copy()
    invalid_data["denied_claims_resubmitted"] = "invalid"
    with pytest.raises(ValidationError):
        StatisticsResponse(**invalid_data)


def test_statistics_response_invalid_ai_predictions():
    """Test invalid instantiation with incorrect ai_predictions data type."""
    invalid_data = valid_data.copy()
    invalid_data["ai_predictions"] = "invalid"
    with pytest.raises(ValidationError):
        StatisticsResponse(**invalid_data)


def test_statistics_response_invalid_last_updated():
    """Test invalid instantiation with incorrect last_updated format."""
    invalid_data = valid_data.copy()
    invalid_data["last_updated"] = "invalid_timestamp"
    with pytest.raises(ValidationError):
        StatisticsResponse(**invalid_data)

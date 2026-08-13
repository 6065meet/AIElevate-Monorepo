"""Unit tests for the Common Mistakes API models."""

from datetime import datetime

import pytest
from pydantic import ValidationError

from app.models.common_mistakes import CommonMistakesResponse, Mistake


def test_mistake_model_valid():
    """Test that the Mistake model correctly initializes with valid data."""
    mistake_data = {
        "mistake_category": "Data Entry",
        "mistake_description": "Incorrect patient ID entered.",
        "occurrence_count": 15,
        "example_claim_id": "A12345",
    }

    mistake = Mistake(**mistake_data)

    assert mistake.mistake_category == "Data Entry"
    assert mistake.mistake_description == "Incorrect patient ID entered."
    assert mistake.occurrence_count == 15
    assert mistake.example_claim_id == "A12345"


def test_mistake_model_invalid():
    """Test that the Mistake model raises validation errors for invalid data."""
    with pytest.raises(ValidationError):
        Mistake(
            mistake_category="Data Entry",
            mistake_description="Missing occurrence count",
            occurrence_count="not_a_number",  # Invalid type
            example_claim_id="A12345",
        )


def test_common_mistakes_response_valid():
    """Test that the CommonMistakesResponse model correctly initializes."""
    response_data = {
        "common_mistakes": [
            {
                "mistake_category": "Billing Error",
                "mistake_description": "Incorrect insurance code.",
                "occurrence_count": 10,
                "example_claim_id": "B67890",
            }
        ],
        "last_updated": datetime.utcnow(),
    }

    response = CommonMistakesResponse(**response_data)

    assert len(response.common_mistakes) == 1
    assert response.common_mistakes[0].mistake_category == "Billing Error"
    assert (
        response.common_mistakes[0].mistake_description == "Incorrect insurance code."
    )
    assert response.common_mistakes[0].occurrence_count == 10
    assert response.common_mistakes[0].example_claim_id == "B67890"
    assert isinstance(response.last_updated, datetime)


def test_common_mistakes_response_invalid():
    """Test that the CommonMistakesResponse model raises errors for invalid data."""
    with pytest.raises(ValidationError):
        CommonMistakesResponse(
            common_mistakes=[
                {
                    "mistake_category": "Billing Error",
                    "mistake_description": "Incorrect insurance code.",
                    "occurrence_count": "not_a_number",  # Invalid type
                    "example_claim_id": "B67890",
                }
            ],
            last_updated="invalid_date",  # Invalid datetime
        )

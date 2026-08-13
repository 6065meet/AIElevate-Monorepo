"""Unit tests for the Denied Claims models."""

from datetime import datetime

import pytest
from pydantic import ValidationError

from app.models.denied_claims import DeniedClaimsResponse

# Sample valid data
valid_data = {
    "total_revenue_recovered": 15000.0,
    "denied_claims": 25,
    "denied_claims_fixed": 15,
    "denied_claims_resubmitted": 10,
    "last_updated": "2025-03-07T12:00:00Z",
}


# Test DeniedClaimsResponse Model
def test_denied_claims_response_valid():
    """Test valid DeniedClaimsResponse model instantiation."""
    claims = DeniedClaimsResponse(**valid_data)
    assert claims.total_revenue_recovered == 15000.0
    assert claims.denied_claims == 25
    assert claims.denied_claims_fixed == 15
    assert claims.denied_claims_resubmitted == 10
    assert isinstance(claims.last_updated, datetime)


def test_denied_claims_response_invalid_last_updated():
    """Test invalid instantiation with incorrect last_updated format."""
    invalid_data = valid_data.copy()
    invalid_data["last_updated"] = "invalid_timestamp"
    with pytest.raises(ValidationError):
        DeniedClaimsResponse(**invalid_data)


def test_denied_claims_response_invalid_revenue_type():
    """Test invalid total_revenue_recovered type."""
    invalid_data = valid_data.copy()
    invalid_data["total_revenue_recovered"] = "invalid"
    with pytest.raises(ValidationError):
        DeniedClaimsResponse(**invalid_data)


def test_denied_claims_response_negative_values():
    """Test negative values validation."""
    invalid_data = valid_data.copy()
    invalid_data["denied_claims"] = -5

    with pytest.raises(ValidationError) as exc_info:
        DeniedClaimsResponse(**invalid_data)

    errors = exc_info.value.errors()
    assert any(
        error["loc"] == ("denied_claims",)
        and "greater than or equal to 0" in error["msg"]
        for error in errors
    )

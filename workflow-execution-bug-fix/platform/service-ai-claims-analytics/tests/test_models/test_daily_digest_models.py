"""Unit tests for the Daily Digest models."""

from datetime import datetime

import pytest
from pydantic import ValidationError

from app.models.daily_digest import (
    ClaimStatistics,
    DailyDigestResponse,
    PlatformPerformance,
    RevenueKPIs,
)

# Sample valid data
valid_data = {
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


# Test RevenueKPIs Model
def test_revenue_kpis_valid():
    """Test valid RevenueKPIs model instantiation."""
    kpis = RevenueKPIs(**valid_data["revenue_kpis"])
    assert kpis.cost_to_collection == 12.5
    assert kpis.revenue_collection_rate == 87.2
    assert kpis.accounts_receivable == 500000


def test_revenue_kpis_invalid():
    """Test invalid RevenueKPIs model instantiation with incorrect data type."""
    with pytest.raises(ValidationError):
        RevenueKPIs(
            cost_to_collection="invalid",
            revenue_collection_rate=87.2,
            accounts_receivable=500000,
        )


# Test ClaimStatistics Model
def test_claim_statistics_valid():
    """Test valid ClaimStatistics model instantiation."""
    claims = ClaimStatistics(**valid_data["claim_statistics"])
    assert claims.denied_claims == 120
    assert claims.denied_claims_fixed == 50
    assert claims.denied_claims_resubmitted == 45


def test_claim_statistics_invalid():
    """Test invalid ClaimStatistics model instantiation with incorrect data type."""
    with pytest.raises(ValidationError):
        ClaimStatistics(
            denied_claims="invalid",
            denied_claims_fixed=50,
            denied_claims_resubmitted=45,
        )


# Test PlatformPerformance Model
def test_platform_performance_valid():
    """Test valid PlatformPerformance model instantiation."""
    performance = PlatformPerformance(**valid_data["platform_performance"])
    assert performance.ai_predictions == 200
    assert performance.common_mistakes_detected == 23


def test_platform_performance_invalid():
    """Test invalid PlatformPerformance model instantiation with incorrect data type."""
    with pytest.raises(ValidationError):
        PlatformPerformance(
            ai_predictions=200,
            common_mistakes_detected="invalid",
        )


# Test DailyDigestResponse Model
def test_daily_digest_valid():
    """Test valid DailyDigestResponse model instantiation."""
    digest = DailyDigestResponse(**valid_data)
    assert digest.revenue_kpis.cost_to_collection == 12.5
    assert digest.claim_statistics.denied_claims == 120
    assert digest.platform_performance.ai_predictions == 200
    assert isinstance(digest.last_updated, datetime)


def test_daily_digest_invalid_last_updated():
    """Test invalid DailyDigestResponse with incorrect last_updated format."""
    invalid_data = valid_data.copy()
    invalid_data["last_updated"] = "invalid_timestamp"
    with pytest.raises(ValidationError):
        DailyDigestResponse(**invalid_data)

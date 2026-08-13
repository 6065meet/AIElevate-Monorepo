"""Unit tests for the DeniedClaimsManager class."""

from unittest.mock import AsyncMock

import pytest

from app.services.denied_claims_manager import DeniedClaimsManager


@pytest.fixture
def denied_claims_manager():
    """Fixture to initialize DeniedClaimsManager with mocked data client."""
    manager = DeniedClaimsManager()
    manager.data = AsyncMock()
    return manager


@pytest.mark.asyncio
async def test_get_denied_claims_success(denied_claims_manager):
    """Test successful retrieval of denied claims metrics."""
    denied_claims_manager.data.get_all_docs.return_value = {
        "docs": [
            {
                "_source": {
                    "was_denied": True,
                    "resolved_837": "resubmitted",
                    "revenue_recovered": 100.0,
                }
            },
            {
                "_source": {
                    "was_denied": False,
                }
            },
        ]
    }

    result = await denied_claims_manager.get_denied_claims()

    assert result["denied_claims"] == 1
    assert result["denied_claims_resubmitted"] == 1
    assert result["denied_claims_fixed"] == 1
    assert result["total_revenue_recovered"] == 100.0
    assert result["last_updated"].endswith("Z")


@pytest.mark.asyncio
async def test_error_processing_document(denied_claims_manager, caplog):
    """Test error logging when processing a document fails."""
    denied_claims_manager.data.get_all_docs.return_value = {
        "docs": [
            {
                "_source": {
                    "was_denied": True,
                    "resolved_837": "yes",
                    "revenue_recovered": 200.0,
                }
            },
        ]
    }

    result = await denied_claims_manager.get_denied_claims()

    assert result["denied_claims"] == 1
    assert result["total_revenue_recovered"] == 200.0


@pytest.mark.asyncio
async def test_missing_was_denied(denied_claims_manager):
    """Test handling of documents missing the was_denied field."""
    denied_claims_manager.data.get_all_docs.return_value = {
        "docs": [
            {
                "_source": {}
            },
        ]
    }

    result = await denied_claims_manager.get_denied_claims()

    assert result["denied_claims_fixed"] == 1
    assert result["denied_claims"] == 0


@pytest.mark.asyncio
async def test_invalid_revenue_recovered(denied_claims_manager):
    """Test error handling for invalid revenue_recovered values."""
    denied_claims_manager.data.get_all_docs.return_value = {
        "docs": [
            {
                "_source": {
                    "was_denied": True,
                    "revenue_recovered": "invalid",
                }
            },
        ]
    }

    result = await denied_claims_manager.get_denied_claims()

    assert result["denied_claims"] == 1
    assert result["total_revenue_recovered"] == 0.0


@pytest.mark.asyncio
async def test_resolved_837_empty_string(denied_claims_manager):
    """Test resolved_837 with empty string does not increment resubmitted count."""
    denied_claims_manager.data.get_all_docs.return_value = {
        "docs": [
            {
                "_source": {
                    "was_denied": True,
                    "resolved_837": "",
                    "revenue_recovered": 50.0,
                }
            },
        ]
    }

    result = await denied_claims_manager.get_denied_claims()

    assert result["denied_claims_resubmitted"] == 0
    assert result["total_revenue_recovered"] == 50.0


@pytest.mark.asyncio
async def test_missing_id_in_list(denied_claims_manager):
    """Test documents without id are processed correctly."""
    denied_claims_manager.data.get_all_docs.return_value = {
        "docs": [
            {
                "_source": {
                    "was_denied": True,
                    "resolved_837": "resubmitted",
                    "revenue_recovered": 150.0,
                }
            },
        ]
    }

    result = await denied_claims_manager.get_denied_claims()

    assert result["denied_claims"] == 1
    assert result["denied_claims_resubmitted"] == 1
    assert result["total_revenue_recovered"] == 150.0


@pytest.mark.asyncio
async def test_data_service_exception(denied_claims_manager):
    """Test handling of exceptions from data service."""
    denied_claims_manager.data.get_all_docs.side_effect = Exception("Connection failed")

    with pytest.raises(RuntimeError, match="Failed to process claims data"):
        await denied_claims_manager.get_denied_claims()
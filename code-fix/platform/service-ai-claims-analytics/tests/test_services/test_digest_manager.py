"""Unit tests for the DigestManager class."""

from unittest.mock import AsyncMock

import pytest

from app.services.digest_manager import DigestManager


@pytest.fixture
def digest_manager():
    """Fixture providing a DigestManager instance for testing."""
    manager = DigestManager()
    manager.data = AsyncMock()
    return manager


@pytest.fixture
def mock_documents():
    """Fixture providing mock document metadata."""
    return [
        {
            "_source": {
                "record_id": "1",
                "was_denied": True,
                "resolved_837": True,
                "837_analysis": "error error",
            }
        },
        {
            "_source": {
                "record_id": "2",
                "was_denied": False,
                "837_analysis": "error",
            }
        },
    ]


class TestDigestManager:
    """Test class for DigestManager functionality."""

    @pytest.mark.asyncio
    async def test_get_digest_success(self, digest_manager, mock_documents):
        """Test successful generation of digest with multiple documents."""
        digest_manager.data.get_all_docs.return_value = {"docs": mock_documents}

        result = await digest_manager.get_digest()

        assert result["claim_statistics"]["denied_claims"] == 1
        assert result["claim_statistics"]["denied_claims_fixed"] == 1
        assert result["claim_statistics"]["denied_claims_resubmitted"] == 1
        assert result["platform_performance"]["common_mistakes_detected"] == 3
        assert result["platform_performance"]["ai_predictions"] == 2
        assert result["revenue_kpis"] == {
            "cost_to_collection": 12.5,
            "revenue_collection_rate": 87.2,
            "accounts_receivable": 500000,
        }
        assert result["last_updated"].endswith("Z")

    @pytest.mark.asyncio
    async def test_get_digest_list_error(self, digest_manager):
        """Test handling of HTTP error when fetching document list."""
        digest_manager.data.get_all_docs.side_effect = Exception(
            "Data service unavailable"
        )

        with pytest.raises(Exception) as exc:
            await digest_manager.get_digest()

        assert "Failed to process digest data" in str(exc.value)

    @pytest.mark.asyncio
    async def test_unique_record_ids(self, digest_manager):
        """Test counting of unique record_ids."""
        mock_docs = [
            {"_source": {"record_id": "1"}},
            {"_source": {"record_id": "1"}},
        ]
        digest_manager.data.get_all_docs.return_value = {"docs": mock_docs}

        result = await digest_manager.get_digest()
        assert result["platform_performance"]["ai_predictions"] == 1

    @pytest.mark.asyncio
    async def test_missing_record_id(self, digest_manager):
        """Test handling of documents without record_id."""
        mock_docs = [
            {"_source": {"was_denied": True}},
        ]
        digest_manager.data.get_all_docs.return_value = {"docs": mock_docs}

        result = await digest_manager.get_digest()
        assert result["platform_performance"]["ai_predictions"] == 0

    @pytest.mark.asyncio
    async def test_common_mistakes_count(self, digest_manager):
        """Test counting of common mistakes from 837_analysis field."""
        mock_docs = [
            {"_source": {"837_analysis": "error error error"}},
        ]
        digest_manager.data.get_all_docs.return_value = {"docs": mock_docs}

        result = await digest_manager.get_digest()
        assert result["platform_performance"]["common_mistakes_detected"] == 3

    @pytest.mark.asyncio
    async def test_revenue_kpis_static(self, digest_manager):
        """Test that revenue KPIs are static values."""
        digest_manager.data.get_all_docs.return_value = {"docs": []}

        result = await digest_manager.get_digest()
        assert result["revenue_kpis"] == {
            "cost_to_collection": 12.5,
            "revenue_collection_rate": 87.2,
            "accounts_receivable": 500000,
        }

    @pytest.mark.asyncio
    async def test_general_exception(self, digest_manager, caplog):
        """Test handling of unexpected exceptions."""
        digest_manager.data.get_all_docs.side_effect = Exception("Connection failed")

        with pytest.raises(Exception) as exc:
            await digest_manager.get_digest()

        assert "Failed to process digest data" in str(exc.value)
        assert "Failed to generate digest" in caplog.text

    @pytest.mark.asyncio
    async def test_get_digest_with_resolved_837_fixed(self, digest_manager):
        """Test digest with resolved_837 set to 'fixed'."""
        mock_docs = [
            {
                "_source": {
                    "record_id": "1",
                    "was_denied": True,
                    "resolved_837": "fixed",
                    "837_analysis": "error",
                }
            },
        ]
        digest_manager.data.get_all_docs.return_value = {"docs": mock_docs}

        result = await digest_manager.get_digest()
        assert result["claim_statistics"]["denied_claims"] == 1
        assert result["claim_statistics"]["denied_claims_resubmitted"] == 1
        assert result["claim_statistics"]["denied_claims_fixed"] == 0

    @pytest.mark.asyncio
    async def test_get_digest_with_resolved_837_resubmitted(self, digest_manager):
        """Test digest with resolved_837 set to 'resubmitted'."""
        mock_docs = [
            {
                "_source": {
                    "record_id": "1",
                    "was_denied": True,
                    "resolved_837": "resubmitted",
                    "837_analysis": "error",
                }
            },
        ]
        digest_manager.data.get_all_docs.return_value = {"docs": mock_docs}

        result = await digest_manager.get_digest()
        assert result["claim_statistics"]["denied_claims_fixed"] == 0
        assert result["claim_statistics"]["denied_claims_resubmitted"] == 1

    @pytest.mark.asyncio
    async def test_get_digest_empty_documents(self, digest_manager):
        """Test digest with empty documents list."""
        digest_manager.data.get_all_docs.return_value = {"docs": []}

        result = await digest_manager.get_digest()
        
        assert result["claim_statistics"]["denied_claims"] == 0
        assert result["claim_statistics"]["denied_claims_fixed"] == 0
        assert result["claim_statistics"]["denied_claims_resubmitted"] == 0
        assert result["platform_performance"]["ai_predictions"] == 0
        assert result["platform_performance"]["common_mistakes_detected"] == 0
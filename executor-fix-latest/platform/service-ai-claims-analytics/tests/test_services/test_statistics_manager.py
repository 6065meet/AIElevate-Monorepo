"""Unit tests for the StatisticsManager class."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.models.statistics import StatisticsResponse
from app.services.statistics_manager import StatisticsManager


@pytest.fixture
def statistics_manager():
    """Return an instance of StatisticsManager for testing."""
    manager = StatisticsManager()
    manager.data = AsyncMock()
    return manager


@pytest.fixture
def mock_documents():
    """Return mock document data with various property combinations."""
    return [
        {
            "was_denied": True,
            "837_analysis": "analysis data",
            "resolved_837": "resolved data",
            "denial_code_carc": "denial code",
        },
        {
            "was_denied": False,
            "837_analysis": "analysis data",
            "resolved_837": None,
            "denial_code_carc": "denial code",
        },
        {
            "was_denied": True,
            "837_analysis": None,
            "resolved_837": "resolved data",
            "denial_code_carc": None,
        },
    ]


class TestStatisticsManager:
    """Tests for the StatisticsManager class."""

    def test_init(self, statistics_manager):
        """Test initialization of StatisticsManager with default settings."""
        assert statistics_manager.index_name == "claim_results"

    def test_get_statistics_helper(self, statistics_manager, mock_documents):
        """Test _get_statistics_helper correctly calculates statistics from data."""
        result = statistics_manager._get_statistics_helper(mock_documents)

        assert result["denied_claims"] == 2
        assert result["ai_predictions"] == 2
        assert result["denied_claims_fixed"] == 2
        assert result["coding_denied_claims"] == 2

    def test_get_statistics_helper_exception(self, statistics_manager):
        """Test _get_statistics_helper handles exceptions properly."""
        with patch(
            "pandas.DataFrame", side_effect=ValueError("DataFrame error")
        ), pytest.raises(ValueError):
            statistics_manager._get_statistics_helper([{}])

    @pytest.mark.asyncio
    async def test_get_statistics_success(self, statistics_manager, mock_documents):
        """Test get_statistics method returns a valid StatisticsResponse."""
        statistics_manager.data.get_all_docs.return_value = {"docs": mock_documents}

        with patch("datetime.datetime") as mock_datetime:
            mock_now = MagicMock()
            mock_now.isoformat.return_value = "2023-01-01T12:00:00+00:00"
            mock_datetime.now.return_value = mock_now

            result = await statistics_manager.get_statistics()

            statistics_manager.data.get_all_docs.assert_called_once_with(
                "claim_results", 10000
            )

            assert isinstance(result, StatisticsResponse)
            assert result.denied_claims == 2
            assert result.ai_predictions == 2
            assert result.denied_claims_fixed == 2
            assert result.coding_denied_claims == 2
            assert result.denied_claims_resubmitted == 0

    @pytest.mark.asyncio
    async def test_get_statistics_exception(self, statistics_manager):
        """Test get_statistics method handles exceptions properly."""
        statistics_manager.data.get_all_docs.side_effect = ValueError("Test error")

        with pytest.raises(ValueError):
            await statistics_manager.get_statistics()

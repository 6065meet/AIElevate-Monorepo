"""Unit tests for the StatisticsManager class."""

from unittest.mock import MagicMock, patch

import pytest

from app.models.statistics import StatisticsResponse
from app.services.statistics_manager import StatisticsManager


@pytest.fixture
def statistics_manager():
    """Return an instance of StatisticsManager for testing."""
    return StatisticsManager()


@pytest.fixture
def mock_document_list():
    """Return a mock list of document metadata with IDs."""
    return [
        {"id": "doc1"},
        {"id": "doc2"},
        {"id": "doc3"},
    ]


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
        assert statistics_manager.data_service_url is not None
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
        error_context = patch(
            "pandas.DataFrame", side_effect=ValueError("DataFrame error")
        )
        with error_context, pytest.raises(ValueError):
            statistics_manager._get_statistics_helper([{}])

    @pytest.mark.asyncio
    async def test_get_statistics_success(
        self, statistics_manager, mock_document_list, mock_documents
    ):
        """Test get_statistics method returns a valid StatisticsResponse."""
        with patch(
            "app.services.statistics_manager.get_documents_list",
            return_value=mock_document_list,
        ) as mock_get_docs_list, patch(
            "app.services.statistics_manager.get_documents",
            return_value=mock_documents,
        ) as mock_get_docs, patch(
            "datetime.datetime"
        ) as mock_datetime:
            mock_now = MagicMock()
            mock_now.isoformat.return_value = "2023-01-01T12:00:00+00:00"
            mock_datetime.now.return_value = mock_now

            result = await statistics_manager.get_statistics()

            mock_get_docs_list.assert_called_once()
            # Include index_name in the assertion
            mock_get_docs.assert_called_once_with(
                mock_document_list, index_name=statistics_manager.index_name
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
        with patch(
            "app.services.statistics_manager.get_documents_list",
            side_effect=ValueError("Test error"),
        ), pytest.raises(ValueError):
            await statistics_manager.get_statistics()

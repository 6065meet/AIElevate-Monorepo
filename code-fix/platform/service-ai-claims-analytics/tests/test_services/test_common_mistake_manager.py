"""Unit tests for the CommonMistakeManager class."""

import logging
from unittest.mock import AsyncMock, MagicMock, patch

import pandas as pd
import pytest

from app.models.common_mistakes import CommonMistakesParams, CommonMistakesResponse
from app.services.common_mistake_manager import CommonMistakeManager


@pytest.fixture
def mock_documents():
    """Fixture to provide mock mistake data."""
    return [
        {
            "mistake_category": "Data Entry",
            "mistake_description": "Incorrect patient ID",
            "occurrence_count": 5,
            "example_claim_id": "A12345",
        },
        {
            "mistake_category": "Billing Error",
            "mistake_description": "Incorrect insurance code",
            "occurrence_count": 10,
            "example_claim_id": "B67890",
        },
        {
            "mistake_category": "Data Entry",
            "mistake_description": "Misspelled name",
            "occurrence_count": 2,
            "example_claim_id": "C13579",
        },
    ]


@pytest.fixture
def mistake_manager():
    """Fixture to initialize CommonMistakeManager."""
    manager = CommonMistakeManager()
    manager.data = AsyncMock()
    return manager


@pytest.mark.asyncio
async def test_get_common_mistakes_no_filters(
    mistake_manager, mock_documents, caplog
):
    """Test retrieving all common mistakes with default parameters."""
    mistake_manager.data.get_all_docs.return_value = {"docs": mock_documents}

    with caplog.at_level(logging.INFO):
        response = await mistake_manager.get_common_mistakes(CommonMistakesParams())

    assert isinstance(response, CommonMistakesResponse)
    assert len(response.common_mistakes) == 3
    assert "Fetching common mistakes" in caplog.text


@pytest.mark.asyncio
async def test_get_common_mistakes_filter_category(
    mistake_manager, mock_documents, caplog
):
    """Test filtering by mistake_category."""
    mistake_manager.data.get_all_docs.return_value = {"docs": mock_documents}

    with caplog.at_level(logging.INFO):
        params = CommonMistakesParams(mistake_category="Data Entry")
        response = await mistake_manager.get_common_mistakes(params)

    assert len(response.common_mistakes) == 2
    assert all(m.mistake_category == "Data Entry" for m in response.common_mistakes)
    assert "Fetching common mistakes" in caplog.text


@pytest.mark.asyncio
async def test_get_common_mistakes_filter_occurrence_count(
    mistake_manager, mock_documents, caplog
):
    """Test filtering by occurrence_count."""
    mistake_manager.data.get_all_docs.return_value = {"docs": mock_documents}

    with caplog.at_level(logging.INFO):
        params = CommonMistakesParams(occurrence_count=5)
        response = await mistake_manager.get_common_mistakes(params)

    assert len(response.common_mistakes) == 1
    assert response.common_mistakes[0].occurrence_count == 5
    assert "Fetching common mistakes" in caplog.text


def test_filter_common_mistakes(mistake_manager, mock_documents):
    """Test the _filter_common_mistakes method directly."""
    params = CommonMistakesParams(
        mistake_category="Data Entry",
        order_by="occurrence_count",
        order="desc",
        limit=10,
        offset=0,
    )

    result_df = mistake_manager._filter_common_mistakes(mock_documents, params)

    assert len(result_df) == 2
    assert result_df.iloc[0]["occurrence_count"] == 5
    assert result_df.iloc[1]["occurrence_count"] == 2


def test_create_common_mistakes_response(mistake_manager, mock_documents):
    """Test the create_common_mistakes_response method."""
    df = pd.DataFrame(mock_documents[:2])

    with patch("datetime.datetime") as mock_datetime:
        mock_now = MagicMock()
        mock_now.replace.return_value = "2025-01-01T12:00:00Z"
        mock_now.isoformat.return_value = "2025-01-01T12:00:00+00:00"
        mock_datetime.now.return_value = mock_now

        response = mistake_manager.create_common_mistakes_response(df)

    assert isinstance(response, CommonMistakesResponse)
    assert len(response.common_mistakes) == 2
    assert response.common_mistakes[0].mistake_category == "Data Entry"
    assert response.common_mistakes[1].mistake_category == "Billing Error"


def test_filter_common_mistakes_exception(mistake_manager):
    """Test exception handling in _filter_common_mistakes method."""
    params = CommonMistakesParams(mistake_category="invalid_category")

    with pytest.raises(KeyError):
        mistake_manager._filter_common_mistakes(None, params)


@pytest.mark.asyncio
async def test_get_common_mistakes_exception(mistake_manager):
    """Test exception handling in get_common_mistakes method."""
    mistake_manager.data.get_all_docs.side_effect = ValueError("Test error")

    with pytest.raises(ValueError):
        await mistake_manager.get_common_mistakes(CommonMistakesParams())


@pytest.mark.asyncio
async def test_get_common_mistakes_sorting(
    mistake_manager, mock_documents
):
    """Test sorting by occurrence_count."""
    mistake_manager.data.get_all_docs.return_value = {"docs": mock_documents}

    params = CommonMistakesParams(order_by="occurrence_count", order="desc")
    response = await mistake_manager.get_common_mistakes(params)

    occurrences = [m.occurrence_count for m in response.common_mistakes]
    assert occurrences == [10, 5, 2]


@pytest.mark.asyncio
async def test_get_common_mistakes_pagination(
    mistake_manager, mock_documents
):
    """Test pagination with limit and offset."""
    mistake_manager.data.get_all_docs.return_value = {"docs": mock_documents}

    params = CommonMistakesParams(
        limit=2,
        offset=1,
        order_by="example_claim_id",
        order="asc",
    )
    response = await mistake_manager.get_common_mistakes(params)

    assert len(response.common_mistakes) == 2
    mistake_categories = [m.mistake_category for m in response.common_mistakes]
    assert "Billing Error" in mistake_categories
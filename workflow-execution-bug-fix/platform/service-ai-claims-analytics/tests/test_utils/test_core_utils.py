"""Unit tests for core utility functions."""

from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from fastapi import HTTPException

from app.core.utils import calculate_denied_metrics, get_documents, get_documents_list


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


class TestCoreUtils:
    """Tests for core utility functions."""

    def test_calculate_denied_metrics_denied_resolved(self):
        """Test calculate_denied_metrics when claim denied and resolved."""
        denied, resolved, accepted, revenue = calculate_denied_metrics(
            was_denied=True, resolved_837=True, revenue_recovered=100.0
        )
        assert denied == 1
        assert resolved == 1
        assert accepted == 0
        assert revenue == 100.0

    def test_calculate_denied_metrics_denied_not_resolved(self):
        """Test calculate_denied_metrics when claim denied but not resolved."""
        denied, resolved, accepted, revenue = calculate_denied_metrics(
            was_denied=True, resolved_837=False, revenue_recovered=50.0
        )
        assert denied == 1
        assert resolved == 0
        assert accepted == 0
        assert revenue == 50.0

    def test_calculate_denied_metrics_not_denied(self):
        """Test calculate_denied_metrics when claim is not denied."""
        denied, resolved, accepted, revenue = calculate_denied_metrics(
            was_denied=False, resolved_837=True, revenue_recovered=25.0
        )
        assert denied == 0
        assert resolved == 0
        assert accepted == 1
        assert revenue == 0.0

    def test_calculate_denied_metrics_invalid_revenue(self):
        """Test calculate_denied_metrics handles invalid revenue input."""
        denied, resolved, accepted, revenue = calculate_denied_metrics(
            was_denied=True, resolved_837=True, revenue_recovered="invalid"
        )
        assert denied == 1
        assert resolved == 1
        assert accepted == 0
        assert revenue == 0.0

    def test_calculate_denied_metrics_none_revenue(self):
        """Test calculate_denied_metrics handles None revenue input."""
        denied, resolved, accepted, revenue = calculate_denied_metrics(
            was_denied=True, resolved_837=True, revenue_recovered=None
        )
        assert denied == 1
        assert resolved == 1
        assert accepted == 0
        assert revenue == 0.0

    @pytest.mark.asyncio
    @patch("httpx.AsyncClient")
    async def test_get_documents_list_success(self, mock_client, mock_document_list):
        """Test get_documents_list function returns expected data when successful."""
        mock_client_instance = AsyncMock()
        mock_client.return_value.__aenter__.return_value = mock_client_instance

        mock_response = MagicMock()
        mock_response.json.return_value = {"docs": mock_document_list}
        mock_response.raise_for_status = MagicMock()

        mock_client_instance.get.return_value = mock_response

        # ADD index_name TO THE FUNCTION CALL
        result = await get_documents_list(index_name="test_index")

        mock_client_instance.get.assert_called_once()
        assert result == mock_document_list

    @pytest.mark.asyncio
    @patch("httpx.AsyncClient")
    async def test_get_documents_list_http_error(self, mock_client):
        """Test get_documents_list function properly handles HTTP errors."""
        mock_client_instance = AsyncMock()
        mock_client.return_value.__aenter__.return_value = mock_client_instance

        http_error = httpx.HTTPError("Error")
        http_error.response = MagicMock()
        http_error.response.status_code = 500

        mock_client_instance.get.side_effect = http_error

        # ADD index_name TO THE FUNCTION CALL
        with pytest.raises(HTTPException) as excinfo:
            await get_documents_list(index_name="test_index")

        assert excinfo.value.status_code == 500
        assert "Unable to fetch documents from data service" in excinfo.value.detail

    @pytest.mark.asyncio
    @patch("httpx.AsyncClient")
    async def test_get_documents_success(
        self, mock_client, mock_document_list, mock_documents
    ):
        """Test get_documents function returns expected data when successful."""
        mock_client_instance = AsyncMock()
        mock_client.return_value.__aenter__.return_value = mock_client_instance

        mock_responses = []
        for i, _doc in enumerate(mock_document_list):
            mock_response = MagicMock()
            mock_response.json.return_value = {"properties": mock_documents[i]}
            mock_response.raise_for_status = MagicMock()
            mock_responses.append(mock_response)

        mock_client_instance.get.side_effect = mock_responses

        # ADD index_name TO THE FUNCTION CALL
        result = await get_documents(mock_document_list, index_name="test_index")

        assert mock_client_instance.get.call_count == len(mock_document_list)
        assert result == mock_documents

    @pytest.mark.asyncio
    @patch("httpx.AsyncClient")
    async def test_get_documents_http_error(self, mock_client, mock_document_list):
        """Test get_documents function properly handles HTTP errors."""
        mock_client_instance = AsyncMock()
        mock_client.return_value.__aenter__.return_value = mock_client_instance

        http_error = httpx.HTTPError("Error")
        http_error.response = MagicMock()
        http_error.response.status_code = 500

        mock_client_instance.get.side_effect = http_error

        # ADD index_name TO THE FUNCTION CALL
        with pytest.raises(HTTPException) as excinfo:
            await get_documents(mock_document_list, index_name="test_index")

        assert excinfo.value.status_code == 500
        assert "Unable to fetch document" in excinfo.value.detail

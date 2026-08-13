"""Unit tests for core utility functions."""

from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException

from app.core.utils import calculate_denied_metrics, get_documents, get_documents_list


@pytest.fixture
def mock_document_list():
    """Fixture providing a mock list of document metadata."""
    return [
        {"id": "doc1"},
        {"id": "doc2"},
        {"id": "doc3"},
    ]


@pytest.fixture
def mock_documents():
    """Fixture providing mock document data with various denial scenarios."""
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
    """Test class for core utility functions."""

    def test_calculate_denied_metrics_denied_resolved(self):
        """Test metrics calculation for denied and resolved claims."""
        denied, resolved, accepted, revenue = calculate_denied_metrics(
            was_denied=True, resolved_837=True, revenue_recovered=100.0
        )
        assert denied == 1
        assert resolved == 1
        assert accepted == 0
        assert revenue == 100.0

    def test_calculate_denied_metrics_denied_not_resolved(self):
        """Test metrics calculation for denied but unresolved claims."""
        denied, resolved, accepted, revenue = calculate_denied_metrics(
            was_denied=True, resolved_837=False, revenue_recovered=50.0
        )
        assert denied == 1
        assert resolved == 0
        assert accepted == 0
        assert revenue == 50.0

    def test_calculate_denied_metrics_not_denied(self):
        """Test metrics calculation for non-denied claims."""
        denied, resolved, accepted, revenue = calculate_denied_metrics(
            was_denied=False, resolved_837=True, revenue_recovered=25.0
        )
        assert denied == 0
        assert resolved == 0
        assert accepted == 1
        assert revenue == 0.0

    def test_calculate_denied_metrics_invalid_revenue(self):
        """Test metrics calculation with invalid revenue data."""
        denied, resolved, accepted, revenue = calculate_denied_metrics(
            was_denied=True, resolved_837=True, revenue_recovered="invalid"
        )
        assert denied == 1
        assert resolved == 1
        assert accepted == 0
        assert revenue == 0.0

    def test_calculate_denied_metrics_none_revenue(self):
        """Test metrics calculation with None revenue."""
        denied, resolved, accepted, revenue = calculate_denied_metrics(
            was_denied=True, resolved_837=True, revenue_recovered=None
        )
        assert denied == 1
        assert resolved == 1
        assert accepted == 0
        assert revenue == 0.0

    @pytest.mark.asyncio
    @patch("app.core.utils.APIClient")
    async def test_get_documents_list_http_error(self, mock_api_client_class):
        """Test handling of HTTP errors when fetching documents list."""
        mock_client = AsyncMock()
        mock_client.get.side_effect = Exception("API Error")
        mock_api_client_class.return_value.__aenter__.return_value = mock_client

        with pytest.raises(HTTPException) as excinfo:
            await get_documents_list(index_name="test_index")

        assert excinfo.value.status_code == 500
        assert "Unable to fetch documents from data service" in excinfo.value.detail

    @pytest.mark.asyncio
    @patch("app.core.utils.APIClient")
    async def test_get_documents_success(
        self, mock_api_client_class, mock_document_list, mock_documents
    ):
        """Test successful retrieval of multiple documents."""
        mock_client = AsyncMock()
        mock_responses = []
        for i, _doc in enumerate(mock_document_list):
            mock_response = AsyncMock()
            mock_response.json = AsyncMock(
                return_value={"properties": mock_documents[i]}
            )
            mock_responses.append(mock_response)

        mock_client.get.side_effect = mock_responses
        mock_api_client_class.return_value.__aenter__.return_value = mock_client

        result = await get_documents(mock_document_list, index_name="test_index")

        assert mock_client.get.call_count == len(mock_document_list)
        assert result == mock_documents

    @pytest.mark.asyncio
    @patch("app.core.utils.APIClient")
    async def test_get_documents_http_error(
        self, mock_api_client_class, mock_document_list
    ):
        """Test handling of HTTP errors when fetching individual documents."""
        mock_client = AsyncMock()
        mock_client.get.side_effect = Exception("API Error")
        mock_api_client_class.return_value.__aenter__.return_value = mock_client

        with pytest.raises(HTTPException) as excinfo:
            await get_documents(mock_document_list, index_name="test_index")

        assert excinfo.value.status_code == 500
        assert "Unable to fetch document doc1 from data service" in excinfo.value.detail

    @pytest.mark.asyncio
    @patch("app.core.utils.APIClient")
    async def test_get_documents_partial_failure(
        self, mock_api_client_class, mock_document_list, mock_documents
    ):
        """Test handling of partial failures when fetching documents."""
        mock_client = AsyncMock()

        # First call succeeds
        mock_response1 = AsyncMock()
        mock_response1.json = AsyncMock(
            return_value={"properties": mock_documents[0]}
        )

        # Second call fails during get() call
        mock_response2 = AsyncMock()
        mock_response2.get = AsyncMock(side_effect=Exception("API Error"))

        # Third call succeeds
        mock_response3 = AsyncMock()
        mock_response3.json = AsyncMock(
            return_value={"properties": mock_documents[2]}
        )

        mock_client.get.side_effect = [
            mock_response1,
            Exception("API Error"),
            mock_response3,
        ]
        mock_api_client_class.return_value.__aenter__.return_value = mock_client

        with pytest.raises(HTTPException) as excinfo:
            await get_documents(mock_document_list, index_name="test_index")

        assert excinfo.value.status_code == 500
        assert "Unable to fetch document doc2 from data service" in excinfo.value.detail

    @pytest.mark.asyncio
    @patch("app.core.utils.APIClient")
    async def test_get_documents_list_with_custom_data_url(
        self, mock_api_client_class, mock_document_list
    ):
        """Test document list retrieval with custom data URL."""
        mock_client = AsyncMock()
        mock_response = AsyncMock()
        mock_response.json = AsyncMock(return_value={"docs": mock_document_list})
        mock_client.get.return_value = mock_response
        mock_api_client_class.return_value.__aenter__.return_value = mock_client

        result = await get_documents_list(
            index_name="test_index", data_url="http://custom-url"
        )

        mock_api_client_class.assert_called_once_with(base_url="http://custom-url")
        mock_client.get.assert_called_once_with(
            "/api/v1/data/indices/test_index/docs", params={"size": 10000}
        )
        assert result == mock_document_list

    @pytest.mark.asyncio
    @patch("app.core.utils.APIClient")
    async def test_get_documents_empty_list(self, mock_api_client_class):
        """Test document retrieval with empty input list."""
        mock_client = AsyncMock()
        mock_api_client_class.return_value.__aenter__.return_value = mock_client

        result = await get_documents([], index_name="test_index")

        mock_client.get.assert_not_called()
        assert result == []

    @pytest.mark.asyncio
    @patch("app.core.utils.APIClient")
    async def test_get_documents_missing_id(
        self, mock_api_client_class, mock_documents
    ):
        """Test document retrieval when some documents lack IDs."""
        mock_client = AsyncMock()
        mock_api_client_class.return_value.__aenter__.return_value = mock_client

        # Document list with one missing ID and one with ID
        document_list = [{"no_id": "doc1"}, {"id": "doc2"}]

        mock_response = AsyncMock()
        mock_response.json = AsyncMock(return_value={"properties": mock_documents[1]})
        mock_client.get.return_value = mock_response

        result = await get_documents(document_list, index_name="test_index")

        # Should only call get for the document with ID
        mock_client.get.assert_called_once_with(
            "/api/v1/data/indices/test_index/docs/doc2"
        )
        assert len(result) == 1
        assert result[0] == mock_documents[1]

    @pytest.mark.asyncio
    @patch("app.core.utils.APIClient")
    async def test_get_documents_json_error(
        self, mock_api_client_class, mock_document_list
    ):
        """Test handling of JSON parsing errors when fetching documents."""
        mock_client = AsyncMock()
        mock_response = AsyncMock()
        mock_response.json = AsyncMock(side_effect=Exception("JSON Error"))
        mock_client.get.return_value = mock_response
        mock_api_client_class.return_value.__aenter__.return_value = mock_client

        with pytest.raises(HTTPException) as excinfo:
            await get_documents(mock_document_list, index_name="test_index")

        assert excinfo.value.status_code == 500
        assert "Unable to fetch document doc1 from data service" in excinfo.value.detail
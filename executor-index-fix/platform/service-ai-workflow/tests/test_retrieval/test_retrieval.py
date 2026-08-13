"""Tests for document store module."""

from unittest.mock import MagicMock, patch

from app.retrieval.document_store import get_es_document_store_for_index


class TestDocumentStore:
    """Test the document store module."""

    @patch("app.retrieval.document_store.elastic_akv_manager")
    def test_get_es_document_store_for_index(self, mock_manager):
        """Test getting a document store for an index."""
        mock_store = MagicMock()
        mock_manager.get_document_store.return_value = mock_store

        result = get_es_document_store_for_index("test_index")

        assert result == mock_store
        mock_manager.get_document_store.assert_called_once_with("test_index")

    @patch("app.retrieval.document_store.elastic_akv_manager")
    def test_get_es_document_store_multiple_calls(self, mock_manager):
        """Test getting document stores for different indices."""
        mock_store1 = MagicMock()
        mock_store2 = MagicMock()
        mock_manager.get_document_store.side_effect = [mock_store1, mock_store2]

        result1 = get_es_document_store_for_index("index1")
        result2 = get_es_document_store_for_index("index2")

        assert result1 == mock_store1
        assert result2 == mock_store2
        assert mock_manager.get_document_store.call_count == 2

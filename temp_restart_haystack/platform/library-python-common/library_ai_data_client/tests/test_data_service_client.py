import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import (
    HTTPStatusError,
    Request,
    RequestError,
    Response,
    TimeoutException,
    USE_CLIENT_DEFAULT,
)

from library_ai_data_client.data_service_client import (
    DataServiceClient,
    DataServiceUnavailable,
)
from library_ai_data_client.core.config import settings


@pytest.fixture
def mock_api_client():
    """Fixture to mock the APIClient."""
    with patch("library_ai_data_client.data_service_client.APIClient") as MockClient:
        instance = MockClient.return_value
        instance.get = AsyncMock()
        instance.post = AsyncMock()
        instance.put = AsyncMock()
        instance.delete = AsyncMock()
        instance.close = AsyncMock()  # Fixed: AsyncMock for async method
        yield instance


@pytest.fixture
def data_service_client(mock_api_client):
    """Fixture to create a DataServiceClient with mocked dependencies."""
    client = DataServiceClient()
    client.client = mock_api_client
    return client


def make_http_error(status: int = 500):
    """Create an HTTPStatusError with mocked request and response."""
    req = Request("GET", "http://mock")
    res = Response(status_code=status, request=req)
    return HTTPStatusError("error", request=req, response=res)


class TestDataServiceClient:
    """Test suite for DataServiceClient."""

    @pytest.mark.asyncio
    async def test_init(self):
        """Test client initialization."""
        with patch(
            "library_ai_data_client.data_service_client.APIClient"
        ) as MockClient:
            client = DataServiceClient()
            # Check that APIClient was called correctly instead of checking base_url attribute
            MockClient.assert_called_once_with(base_url=settings.DATA_SERVICE_URL)
            assert client.client is not None

    @pytest.mark.asyncio
    async def test_get_all_indices_success(self, data_service_client):
        """Test successful retrieval of all indices."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"indices": ["index1", "index2"]})
        mock_response.status_code = 200
        data_service_client.client.get.return_value = mock_response

        result = await data_service_client.get_all_indices()

        assert result == {"indices": ["index1", "index2"]}
        data_service_client.client.get.assert_awaited_once_with(
            "/api/v1/data/indices", timeout=USE_CLIENT_DEFAULT
        )

    @pytest.mark.asyncio
    async def test_get_all_indices_timeout(self, data_service_client):
        """Test timeout handling in get_all_indices."""
        data_service_client.client.get.side_effect = TimeoutException("timeout")

        with pytest.raises(
            DataServiceUnavailable, match="Failed to contact /api/v1/data/indices"
        ):
            await data_service_client.get_all_indices()

    @pytest.mark.asyncio
    async def test_get_all_docs_success(self, data_service_client):
        """Test successful retrieval of all documents."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(
            return_value={"docs": [{"id": "1"}, {"id": "2"}]}
        )
        data_service_client.client.get.return_value = mock_response

        result = await data_service_client.get_all_docs("test-index", size=10)

        assert result == {"docs": [{"id": "1"}, {"id": "2"}]}
        data_service_client.client.get.assert_awaited_once_with(
            "/api/v1/data/indices/test-index/docs?size=10",
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_get_doc_properties_success(self, data_service_client):
        """Test successful retrieval of document properties."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"id": "doc1", "name": "test"})
        data_service_client.client.get.return_value = mock_response

        result = await data_service_client.get_doc_properties("test-index", "doc1")

        assert result == {"id": "doc1", "name": "test"}
        data_service_client.client.get.assert_awaited_once_with(
            "/api/v1/data/indices/test-index/docs/doc1",
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_get_doc_properties_http_error(self, data_service_client):
        """Test error handling in get_doc_properties."""
        data_service_client.client.get.side_effect = make_http_error(404)

        with pytest.raises(HTTPStatusError):
            await data_service_client.get_doc_properties("index", "doc-id")

    @pytest.mark.asyncio
    async def test_create_document_success(self, data_service_client):
        """Test successful document creation."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"doc_id": "abc"})
        data_service_client.client.post.return_value = mock_response

        document_body = {"key": "value"}
        result = await data_service_client.create_document("test-index", document_body)

        assert result == {"doc_id": "abc"}
        data_service_client.client.post.assert_awaited_once_with(
            "/api/v1/data/indices/test-index?refresh=true",
            data={"document_body": document_body},
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_create_document_refresh_false(self, data_service_client):
        """Test document creation with refresh disabled."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"doc_id": "abc"})
        data_service_client.client.post.return_value = mock_response

        await data_service_client.create_document(
            "test-index",
            {"key": "value"},
            refresh=False,
        )

        data_service_client.client.post.assert_awaited_once_with(
            "/api/v1/data/indices/test-index?refresh=false",
            data={"document_body": {"key": "value"}},
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_create_document_request_error(self, data_service_client):
        """Test error handling in create_document."""
        data_service_client.client.post.side_effect = RequestError("connection failed")

        with pytest.raises(DataServiceUnavailable):
            await data_service_client.create_document("index", {"key": "value"})

    @pytest.mark.asyncio
    async def test_update_document_success(self, data_service_client):
        """Test successful document update."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"updated": True})
        data_service_client.client.put.return_value = mock_response

        document_body = {"key": "updated_value"}
        result = await data_service_client.update_document(
            "test-index", "doc1", document_body
        )

        assert result == {"updated": True}
        data_service_client.client.put.assert_awaited_once_with(
            "/api/v1/data/indices/test-index/doc1?refresh=true",
            data=document_body,
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_update_document_refresh_false(self, data_service_client):
        """Test document update with refresh disabled."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"updated": True})
        data_service_client.client.put.return_value = mock_response

        await data_service_client.update_document(
            "test-index",
            "doc1",
            {"key": "updated_value"},
            refresh=False,
        )

        data_service_client.client.put.assert_awaited_once_with(
            "/api/v1/data/indices/test-index/doc1?refresh=false",
            data={"key": "updated_value"},
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_delete_document_success(self, data_service_client):
        """Test successful document deletion."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"deleted": True})
        data_service_client.client.delete.return_value = mock_response

        result = await data_service_client.delete_document("test-index", "doc1")

        assert result == {"deleted": True}
        data_service_client.client.delete.assert_awaited_once_with(
            "/api/v1/data/indices/test-index/doc1",
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_search_docs_success(self, data_service_client):
        """Test successful document search."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"hits": {"hits": [{"id": "1"}]}})
        data_service_client.client.post.return_value = mock_response

        query_body = {"query": {"match_all": {}}}
        result = await data_service_client.search_docs("test-index", query_body)

        assert result == {"hits": {"hits": [{"id": "1"}]}}
        data_service_client.client.post.assert_awaited_once_with(
            "/api/v1/data/indices/test-index/search",
            data=query_body,
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_search_docs_request_error(self, data_service_client):
        """Test error handling in search_docs."""
        data_service_client.client.post.side_effect = RequestError("search failed")

        with pytest.raises(DataServiceUnavailable):
            await data_service_client.search_docs("index", {"query": {}})

    @pytest.mark.asyncio
    async def test_bulk_create_success(self, data_service_client):
        """Test successful bulk document creation."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"created": 5})
        data_service_client.client.post.return_value = mock_response

        documents = [{"id": "1"}, {"id": "2"}]
        result = await data_service_client.bulk_create("test-index", documents)

        assert result == {"created": 5}
        data_service_client.client.post.assert_awaited_once_with(
            "/api/v1/data/indices/test-index/docs/bulk?refresh=true",
            data=documents,
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_bulk_update_success(self, data_service_client):
        """Test successful bulk document update."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"updated": 3})
        data_service_client.client.put.return_value = mock_response

        documents = [{"id": "1", "status": "updated"}, {"id": "2", "status": "updated"}]
        result = await data_service_client.bulk_update_documents(
            "test-index", documents
        )

        assert result == {"updated": 3}
        data_service_client.client.put.assert_awaited_once_with(
            "/api/v1/data/indices/test-index/docs/bulk?refresh=true",
            data=documents,
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_bulk_delete_success(self, data_service_client):
        """Test successful bulk document deletion."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"deleted": 2})
        data_service_client.client.delete.return_value = mock_response

        doc_ids = ["doc1", "doc2"]
        result = await data_service_client.bulk_delete_documents("test-index", doc_ids)

        assert result == {"deleted": 2}
        data_service_client.client.delete.assert_awaited_once_with(
            "/api/v1/data/indices/test-index/docs/bulk",
            data={"doc_ids": doc_ids},
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_delete_by_query_success(self, data_service_client):
        """Test successful delete by query."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"deleted": 1})
        data_service_client.client.post.return_value = mock_response

        query_body = {"query": {"match": {"status": "inactive"}}}
        result = await data_service_client.delete_by_query(
            "test-index", query_body, refresh=False
        )

        assert result == {"deleted": 1}
        expected_endpoint = (
            "/api/v1/data/indices/test-index/docs/delete-by-query?refresh=false"
        )
        data_service_client.client.post.assert_awaited_once_with(
            expected_endpoint, data=query_body, timeout=USE_CLIENT_DEFAULT
        )

    @pytest.mark.asyncio
    async def test_update_by_query_success(self, data_service_client):
        """Test successful update by query."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"updated": 2})
        data_service_client.client.post.return_value = mock_response

        query_body = {"query": {"match": {"status": "active"}}}
        result = await data_service_client.update_by_query(
            "test-index", query_body, refresh=True
        )

        assert result == {"updated": 2}
        expected_endpoint = (
            "/api/v1/data/indices/test-index/docs/update-by-query?refresh=true"
        )
        data_service_client.client.post.assert_awaited_once_with(
            expected_endpoint, data=query_body, timeout=USE_CLIENT_DEFAULT
        )

    @pytest.mark.asyncio
    async def test_get_index_mapping_success(self, data_service_client):
        """Test successful retrieval of index mapping."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"mappings": {"properties": {}}})
        data_service_client.client.get.return_value = mock_response

        result = await data_service_client.get_index_mapping("test-index")

        assert result == {"mappings": {"properties": {}}}
        data_service_client.client.get.assert_awaited_once_with(
            "/api/v1/data/indices/test-index/mapping",
            timeout=USE_CLIENT_DEFAULT,
        )

    @pytest.mark.asyncio
    async def test_client_level_timeout_default(self, mock_api_client):
        """Test that client-level timeout is used when no method timeout is provided."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"indices": ["index1"]})
        mock_api_client.get.return_value = mock_response

        client = DataServiceClient(timeout=5)
        client.client = mock_api_client

        result = await client.get_all_indices()

        assert result == {"indices": ["index1"]}
        mock_api_client.get.assert_awaited_once_with(
            "/api/v1/data/indices", timeout=5
        )

    @pytest.mark.asyncio
    async def test_method_level_timeout_override(self, mock_api_client):
        """Test that method-level timeout overrides client-level timeout."""
        mock_response = AsyncMock()
        mock_response.json = MagicMock(return_value={"indices": ["index1"]})
        mock_api_client.get.return_value = mock_response

        client = DataServiceClient(timeout=5)
        client.client = mock_api_client

        result = await client.get_all_indices(timeout=2)

        assert result == {"indices": ["index1"]}
        mock_api_client.get.assert_awaited_once_with(
            "/api/v1/data/indices", timeout=2
        )

    @pytest.mark.asyncio
    async def test_close(self, data_service_client):
        """Test client close method."""
        await data_service_client.close()
        data_service_client.client.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_logging_on_success(self, data_service_client):
        """Test logging on successful request."""
        mock_response = AsyncMock()
        mock_response.status_code = 200
        mock_response.json = MagicMock(return_value={"success": True})
        data_service_client.client.get.return_value = mock_response

        with patch.object(data_service_client.logger, "debug") as mock_debug:
            await data_service_client.get_all_indices()

            # Check that debug logs were called
            assert mock_debug.call_count >= 2

    @pytest.mark.asyncio
    async def test_logging_on_error(self, data_service_client):
        """Test logging on error."""
        data_service_client.client.get.side_effect = TimeoutException("timeout")

        with patch.object(data_service_client.logger, "error") as mock_error:
            with pytest.raises(DataServiceUnavailable):
                await data_service_client.get_all_indices()

            mock_error.assert_called_once()

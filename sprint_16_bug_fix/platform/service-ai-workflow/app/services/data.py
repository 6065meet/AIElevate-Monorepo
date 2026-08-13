"""Async service for interacting with Service-AI-Data."""

from httpx import HTTPStatusError, RequestError, TimeoutException
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings


class DataServiceUnavailable(Exception):
    """Raised when unavailable due to connection or timeout errors."""

    pass


class DataServiceClient:
    """Async client for communicating with the Service-AI-Data API."""

    def __init__(self):
        """Initialize the DataServiceClient with a shared async API client."""
        self.logger = setup_logging("service-ai-workflow")
        self.client = APIClient(base_url=settings.DATA_SERVICE_URL)

    async def _request(self, method: str, endpoint: str, **kwargs):
        """Help to send an HTTP request using the shared async API client.

        Args:
            method (str): The HTTP method name ('get', 'post', 'put', 'delete').
            endpoint (str): The endpoint path relative to the base URL.
            **kwargs: Additional arguments like 'data' or 'params'.

        Returns:
            dict: Parsed JSON response from the service.

        Raises:
            DataServiceUnavailable: For connection or timeout-related issues.
            HTTPStatusError: For non-2xx HTTP responses (e.g., 400, 500).

        """
        try:
            self.logger.debug(f"{method.upper()} {endpoint} | Payload: {kwargs}")
            http_method = getattr(self.client, method)
            response = await http_method(endpoint, **kwargs)
            self.logger.debug(f"Response status: {response.status_code}")
            return response.json()
        except (TimeoutException, RequestError) as ex:
            self.logger.error(f"Data service request failed: {ex}")
            raise DataServiceUnavailable(f"Failed to contact {endpoint}") from ex
        except HTTPStatusError as he:
            self.logger.error(
                f"HTTP error on {method.upper()}\
                {endpoint}: {he.response.text}"
            )
            raise

    async def get_all_indices(self):
        """Retrieve all Elasticsearch indices from the data service.

        Returns:
            dict: JSON list of index names.

        """
        return await self._request("get", "/api/v1/data/indices")

    async def get_all_docs(self, index: str, size: int):
        """Retrieve all documents from a specified index.

        Args:
            index (str): The name of the Elasticsearch index.
            size (int): The number of docs to return.

        Returns:
            dict: JSON list of documents.

        """
        return await self._request(
            "get", f"/api/v1/data/indices/{index}/docs?size={size}"
        )

    async def get_doc_properties(self, index: str, doc_id: str):
        """Retrieve metadata or properties of a single document.

        Args:
            index (str): The index where the document resides.
            doc_id (str): The ID of the document.

        Returns:
            dict: JSON object with document properties.

        """
        return await self._request("get", f"/api/v1/data/indices/{index}/docs/{doc_id}")

    async def create_document(self, index: str, document_body: dict):
        """Create a new document in the specified index.

        Args:
            index (str): The Elasticsearch index to insert into.
            document_body (dict): The document payload to store.

        Returns:
            dict: JSON object describing the inserted document.

        """
        return await self._request(
            "post",
            f"/api/v1/data/indices/{index}",
            data={"document_body": document_body},
        )

    async def bulk_create(self, index: str, documents: list[dict]):
        """Create multiple documents in the specified index.

        Args:
            index (str): The Elasticsearch index to insert into.
            documents (list[dict]): List of document payloads to store.

        Returns:
            dict: JSON response describing the bulk insert operation.

        """
        return await self._request(
            "post",
            f"/api/v1/data/indices/{index}/docs/bulk",
            data=documents,
        )

    async def update_document(self, index: str, doc_id: str, document_body: dict):
        """Update an existing document in the specified index.

        Args:
            index (str): The Elasticsearch index where the document exists.
            doc_id (str): The document ID to update.
            document_body (dict): The new document content.

        Returns:
            dict: JSON response from the update operation.

        """
        return await self._request(
            "put",
            f"/api/v1/data/indices/{index}/{doc_id}",
            data=document_body,
        )

    async def delete_document(self, index: str, doc_id: str):
        """Delete a document by index and document ID.

        Args:
            index (str): The index containing the document.
            doc_id (str): The ID of the document to delete.

        Returns:
            dict: JSON response indicating deletion status.

        """
        return await self._request("delete", f"/api/v1/data/indices/{index}/{doc_id}")

    async def search_docs(self, index: str, query_body: dict):
        """Search documents in an index using a raw Elasticsearch query.

        Args:
            index (str): The index to search within.
            query_body (dict): Raw Elasticsearch DSL query.

        Returns:
            dict: JSON list of matching documents.

        """
        return await self._request(
            "post", f"/api/v1/data/indices/{index}/search", data=query_body
        )

    async def close(self):
        """Gracefully close the underlying HTTP client."""
        await self.client.close()

    async def delete_by_query(self, index: str, query_body: dict, refresh: bool = True):
        """Delete documents matching the query from the specified index.

        Args:
            index: Target index.
            query_body: Raw Elasticsearch DSL (no top-level 'root' key).
            refresh: Whether to refresh the index after deletion.

        Returns:
            dict: Summary of the delete-by-query operation from the data service.

        """
        refresh_str = "true" if refresh else "false"
        endpoint = (
            f"/api/v1/data/indices/{index}/docs/delete-by-query?refresh={refresh_str}"
        )
        return await self._request("post", endpoint, data=query_body)

    async def update_by_query(self, index: str, query_body: dict, refresh: bool = True):
        """Update documents matching the query in the specified index.

        Args:
            index: Target index.
            query_body: Raw Elasticsearch DSL (no top-level 'root' key).
            refresh: Whether to refresh the index after the update.

        Returns:
            dict: Summary of the update-by-query operation from the data service.

        """
        refresh_str = "true" if refresh else "false"
        endpoint = (
            f"/api/v1/data/indices/{index}/docs/update-by-query?refresh={refresh_str}"
        )
        return await self._request("post", endpoint, data=query_body)

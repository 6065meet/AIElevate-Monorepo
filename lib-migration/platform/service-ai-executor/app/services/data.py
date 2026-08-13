"""Service for interacting with the Data API."""

import traceback

from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings

logger = setup_logging("service-ai-executor")


class DataService:
    """Service for interacting with the Data API."""

    def __init__(self):
        """Initialize the Data API client."""
        self.client = APIClient(base_url=f"{settings.DATA_URL}/api/v1")
        self.index = settings.ELASTIC_INDEX

    async def search(self, query: dict) -> list[dict]:
        """Perform a search query against the index."""
        try:
            logger.debug(f"Searching data index with query: {query}")
            response = await self.client.post(
                "data/indices/workflows/search",
                data=query,
            )
            data = response.json()
            docs = data.get("hits", []).get("hits", [])
            logger.info(f"Search returned {len(docs)} workflows.")
            return docs
        except Exception as e:
            logger.error(
                f"DataService.search failed: {e}\nTraceback:\n{traceback.format_exc()}"
            )
            raise

    async def update_document(self, doc_id: str, body: dict):
        """Update a document in the index."""
        try:
            logger.debug(f"Updating document {doc_id} with body: {body}")
            response = await self.client.put(
                f"data/indices/workflows/{doc_id}",
                data=body,
            )
            logger.info(f"Successfully updated document {doc_id}.")
            return response
        except Exception as e:
            logger.error(f"Failed to update document {doc_id}: {e}")
            raise

    async def create_document(self, body: dict):
        """Create a new document in the index."""
        try:
            logger.debug(
                f"Creating new document in index '{self.index}' with body: {body}"
            )
            response = await self.client.post(
                f"data/indices/{self.index}",
                data={"document_body": body},
            )
            logger.info(f"Successfully created new document in index '{self.index}'.")
            return response
        except Exception as e:
            logger.error(f"Failed to create document in index '{self.index}': {e}")
            raise

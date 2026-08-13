"""Helper functions for claims analytics."""

from fastapi import HTTPException
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings

DATA_URL = settings.DATA_SERVICE_URL
INDEX_NAME = settings.INDEX_NAME

logger = setup_logging("service-ai-claims-analytics")


def calculate_denied_metrics(was_denied, resolved_837, revenue_recovered=0.0):
    """Calculate metrics for denied claims processing with safe revenue conversion.

    Args:
        was_denied (bool): Whether the claim was denied
        resolved_837 (bool): Whether the 837 issue was resolved
        revenue_recovered (float, optional): Amount of revenue recovered. Defaults
        to 0.0.

    Returns:
        tuple: A tuple containing (denied_count, resolved_count, accepted_count,
        revenue)

    """
    try:
        revenue = float(revenue_recovered)
    except (TypeError, ValueError):
        revenue = 0.0

    if was_denied:
        return (
            1,
            1 if resolved_837 else 0,
            0,
            revenue,
        )
    return (0, 0, 1, 0.0)


async def get_documents_list(index_name: str, data_url: str = DATA_URL):
    """Get a list of document IDs from the data service.

    Args:
        data_url (str, optional): Base URL for the data service. Defaults to DATA_URL.
        index_name (str, optional): Index name to query. Defaults to INDEX_NAME.

    Returns:
        list: A list of document metadata dictionaries containing doc_ids

    Raises:
        HTTPException: If there is an error fetching documents from the data service

    """
    list_url = f"/api/v1/data/indices/{index_name}/docs"
    logger.info(f"Fetching document list, url: {data_url}{list_url}")

    try:
        async with APIClient(base_url=data_url) as client:
            response = await client.get(list_url, params={"size": 10000})
            response_data = await response.json()
            docs = response_data["docs"]
            logger.info(f"Successfully fetched document list, doc_count: {len(docs)}")
            return docs
    except Exception as he:
        logger.error(
            f"Error fetching list of docs, url: {data_url}{list_url}, "
            f"error: {str(he)}"
        )
        raise HTTPException(
            status_code=500, detail="Unable to fetch documents from data service."
        ) from he


async def get_documents(document_list, index_name: str):
    """Retrieve full document properties for each document ID in the provided list.

    Args:
        document_list: List of document IDs to retrieve
        index_name (str): Name of the Elasticsearch index to query

    Returns:
        list: A list of document property dictionaries

    Raises:
        HTTPException: If there is an error fetching document details from the data
        service

    """
    logger.info(f"Fetching document details, document_count: {len(document_list)}")
    documents = []

    async with APIClient(base_url=DATA_URL) as client:
        for document in document_list:
            # Use get() to safely access the 'id' key
            doc_id = document.get("id")
            if not doc_id:
                logger.warning(f"Skipping document without ID: {document}")
                continue

            detail_url = f"/api/v1/data/indices/{index_name}/docs/{doc_id}"

            try:
                response = await client.get(detail_url)
                response_data = await response.json()
                documents.append(response_data["properties"])
            except Exception as he:
                logger.error(
                    f"Error fetching document details, doc_id: {doc_id}, "
                    f"error: {str(he)}"
                )
                raise HTTPException(
                    status_code=500,
                    detail=f"Unable to fetch document {doc_id} from data service.",
                ) from he

    logger.info(f"Successfully fetched all document details, count: {len(documents)}")
    return documents
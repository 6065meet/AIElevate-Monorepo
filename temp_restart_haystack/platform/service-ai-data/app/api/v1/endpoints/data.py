"""Data API endpoints for managing Elasticsearch indices and documents."""

from typing import Annotated

from elasticsearch import BadRequestError, NotFoundError
from fastapi import APIRouter, Body, Depends, HTTPException, Query
from library_ai_logging.logging_config import setup_logging

from app.api.dependencies import get_data_manager
from app.managers.data_manager import DataManager
from app.models.document import (
    BulkDeleteRequest,
    BulkDocumentCreateItem,
    BulkDocumentResponse,
    BulkDocumentUpdateItem,
    CreateDocumentRequest,
    DocListResponse,
    DocPropertiesResponse,
    DocumentCreateResponse,
    DocumentDeleteResponse,
    DocumentUpdateResponse,
)
from app.models.index import IndexResponse, MappingResponse
from app.models.query import (
    ByQueryResponse,
    ElasticsearchQuery,
    ElasticsearchSearchResponse,
    FieldSearchRequest,
)

# Setup logging
logger = setup_logging()

router = APIRouter()

DataManagerDependency = Annotated[DataManager, Depends(get_data_manager)]


@router.post(
    "/indices/{index}/search",
    response_model=ElasticsearchSearchResponse,
    response_model_exclude_unset=True,
)
async def search_raw_query(
    index: str,
    query: ElasticsearchQuery,
    data_manager: DataManagerDependency,
):
    """Submit a raw Elasticsearch query against the specified index."""
    try:
        response = await data_manager.raw_search(index, query.root)
        return ElasticsearchSearchResponse(**response)
    except HTTPException as e:
        logger.warning(f"Search failed: {e.detail}")
        raise e
    except Exception as e:
        logger.error(f"Unhandled search error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.post(
    "/indices/{index}/search/field",
    response_model=ElasticsearchSearchResponse,
    response_model_exclude_unset=True,
)
async def search_field(
    index: str,
    req: FieldSearchRequest,
    data_manager: DataManagerDependency,
):
    """Search a single field with 'term' | 'terms' | 'match'."""
    try:
        response = await data_manager.search_field(index, req)
        return ElasticsearchSearchResponse(**response)
    except HTTPException as e:
        logger.warning(f"Field search failed: {e.detail}")
        raise e
    except Exception as e:
        logger.error(f"Unhandled field search error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.get("/indices/{index}/mapping", response_model=MappingResponse)
async def get_index_mapping(
    index: str,
    data_manager: DataManagerDependency,
):
    """Get the mapping for a specific index."""
    try:
        mapping = await data_manager.get_index_mapping(index)
        print(mapping)
        logger.info(f"Retrieved mapping for index {index}")
        return MappingResponse(indices=[index], mapping=mapping)
    except HTTPException as e:
        logger.warning(f"Mapping not found for index {index}: {e.detail}")
        raise e
    except Exception as e:
        logger.error(f"Error getting mapping for index {index}: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.get("/indices", response_model=IndexResponse)
async def get_all_indices(
    data_manager: DataManagerDependency,
):
    """Get all indices from Elasticsearch."""
    try:
        indices = await data_manager.get_all_indices()
        logger.info("Successfully fetched all indices")
        return IndexResponse(indices=list(indices.keys()))
    except HTTPException as e:
        logger.warning(f"Error getting indices: {e.detail}")
        raise e
    except Exception as e:
        logger.error(f"Error getting indices: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.get("/indices/{index}/docs", response_model=DocListResponse)
async def get_all_docs(
    index: str,
    data_manager: DataManagerDependency,
    size: int = Query(10, gt=0, le=10000),
):
    """Get all documents for a given index."""
    try:
        docs = await data_manager.get_all_docs(index, size)
        logger.debug(f"Retrieved {len(docs)} documents from {index}")
        return DocListResponse(docs=docs)
    except HTTPException as e:
        logger.warning(f"Client error getting docs: {e.detail}")
        raise e
    except Exception as e:
        logger.error(f"Error getting docs: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.get("/indices/{index}/docs/{doc_id}", response_model=DocPropertiesResponse)
async def get_doc_properties(
    index: str,
    doc_id: str,
    data_manager: DataManagerDependency,
):
    """Get properties for a specific document."""
    try:
        properties = await data_manager.get_doc_properties(index, doc_id)
        logger.info(f"Retrieved properties for {doc_id}")
        return DocPropertiesResponse(properties=properties)
    except HTTPException as e:
        logger.warning(f"Document not found: {doc_id}")
        raise e
    except Exception as e:
        logger.error(f"Error getting doc properties: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.post("/indices/{index}", response_model=DocumentCreateResponse, status_code=201)
async def create_document(
    index: str,
    request: CreateDocumentRequest,
    data_manager: DataManagerDependency,
    refresh: bool = Query(True, description="Refresh the index after creation"),
):
    """Create a new document in the specified index."""
    try:
        doc_info = await data_manager.create_document(
            index, request.document_body, refresh
        )
        logger.info(f"Created document {doc_info.doc_id} in index {index}")
        return doc_info
    except HTTPException as e:
        logger.warning(f"Document creation failed: {e.detail}")
        raise e
    except BadRequestError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except NotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except Exception as e:
        logger.error(f"Document creation failed: {str(e)}")
        raise HTTPException(
            status_code=500, detail=f"Document creation failed: {str(e)}"
        ) from e


@router.put("/indices/{index}/{doc_id}", response_model=DocumentUpdateResponse)
async def update_document(
    index: str,
    doc_id: str,
    data_manager: DataManagerDependency,
    update_data: dict = Body(...),  # noqa: B008
    refresh: bool = Query(True, description="Refresh the index after update"),
):  # noqa: B008
    """Update an existing document."""
    try:
        await data_manager.update_document(index, doc_id, update_data, refresh)
        logger.info(f"Updated document {doc_id} in index {index}")
        return DocumentUpdateResponse(message="Document updated successfully")
    except HTTPException as e:
        logger.warning(f"Document update failed: {e.detail}")
        raise e
    except BadRequestError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except NotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except Exception as e:
        logger.error(f"Error updating document: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.delete("/indices/{index}/{doc_id}", response_model=DocumentDeleteResponse)
async def delete_document(
    index: str,
    doc_id: str,
    data_manager: DataManagerDependency,
    refresh: bool = Query(True, description="Refresh the index after deletion"),
):
    """Remove a document."""
    try:
        await data_manager.delete_document(index, doc_id, refresh)
        logger.info(f"Deleted document {doc_id} from index {index}")
        return DocumentDeleteResponse(message="Document deleted successfully")
    except HTTPException as e:
        logger.warning(f"Document deletion failed: {e.detail}")
        raise e
    except BadRequestError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except NotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except Exception as e:
        logger.error(f"Error deleting document: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.put(
    "/indices/{index}/docs/bulk",
    response_model=BulkDocumentResponse,
    summary="Bulk Update Documents",
    description="Bulk update or upsert documents using Elasticsearch's bulk API.",
)
async def bulk_update_documents(
    index: str,
    data_manager: DataManagerDependency,
    documents: list[BulkDocumentUpdateItem] = Body(  # noqa: B008
        ..., description="List of documents with '_id'"
    ),
    refresh: bool = Query(True, description="Refresh the index after update"),
):
    """Bulk update or upsert documents in the specified index."""
    if not documents:
        raise HTTPException(status_code=400, detail="At least one document is required")

    try:
        docs_as_dict = [doc.model_dump(by_alias=False) for doc in documents]
        result = await data_manager.bulk_update_documents(
            index, docs_as_dict, refresh=refresh
        )

        return result
    except HTTPException as e:
        raise e
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@router.post(
    "/indices/{index}/docs/bulk",
    response_model=BulkDocumentResponse,
    summary="Bulk Create Documents",
    description="Bulk create documents using Elasticsearch's bulk API.",
)
async def bulk_create_documents(
    index: str,
    data_manager: DataManagerDependency,
    documents: list[BulkDocumentCreateItem] = Body(  # noqa: B008
        ..., description="List of documents with '_id'"
    ),
    refresh: bool = Query(True, description="Refresh the index after create"),
):
    """Bulk create documents in the specified index."""
    if not documents:
        raise HTTPException(status_code=400, detail="At least one document is required")

    try:
        docs_as_dict = [doc.model_dump(by_alias=False) for doc in documents]
        result = await data_manager.bulk_create_documents(
            index, docs_as_dict, refresh=refresh
        )
        return result
    except HTTPException as e:
        raise e
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@router.delete(
    "/indices/{index}/docs/bulk",
    response_model=BulkDocumentResponse,
    summary="Bulk Delete Documents",
    description="Bulk delete documents using Elasticsearch's bulk API.",
)
async def bulk_delete_documents(
    index: str,
    data_manager: DataManagerDependency,
    payload: BulkDeleteRequest = Body(  # noqa: B008
        ..., description="List of document IDs to delete"
    ),
):
    """Bulk delete documents in the specified index."""
    if not payload.doc_ids:
        raise HTTPException(
            status_code=400, detail="At least one document ID is required"
        )

    try:
        result = await data_manager.bulk_delete_documents(index, payload.doc_ids)
        return result
    except HTTPException as e:
        raise e
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@router.post(
    "/indices/{index}/docs/delete-by-query",
    response_model=ByQueryResponse,
    response_model_exclude_none=True,
    summary="Delete Documents by Query",
    description="Delete documents that match a provided Elasticsearch query.",
)
async def delete_by_query_endpoint(
    index: str,
    query: ElasticsearchQuery,
    data_manager: DataManagerDependency,
    refresh: bool = Query(True, description="Refresh the index after deletion"),
):
    """Delete documents matching the given query from the specified index."""
    try:
        result = await data_manager.delete_by_query(index, query.root, refresh)
        logger.info(
            f"Delete-by-query on {index}\
                removed {result.get('deleted', 0)} of {result.get('total', 0)} docs"
        )
        return ByQueryResponse(**result)
    except HTTPException as e:
        logger.warning(f"Delete-by-query failed: {e.detail}")
        raise e
    except Exception as e:
        logger.error(f"Unhandled delete-by-query error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.post(
    "/indices/{index}/docs/update-by-query",
    response_model=ByQueryResponse,
    response_model_exclude_none=True,
    summary="Update Documents by Query",
    description="Update documents that match a provided Elasticsearch query.",
)
async def update_by_query_endpoint(
    index: str,
    query: ElasticsearchQuery,
    data_manager: DataManagerDependency,
    refresh: bool = Query(True, description="Refresh the index after deletion"),
):
    """Update documents matching the given query from the specified index."""
    try:
        result = await data_manager.update_by_query(index, query.root, refresh)
        logger.info(
            f"Update-by-query on {index}\
                removed {result.get('updated', 0)} of {result.get('total', 0)} docs"
        )
        return ByQueryResponse(**result)
    except HTTPException as e:
        logger.warning(f"update-by-query failed: {e.detail}")
        raise e
    except Exception as e:
        logger.error(f"Unhandled update-by-query error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e)) from e

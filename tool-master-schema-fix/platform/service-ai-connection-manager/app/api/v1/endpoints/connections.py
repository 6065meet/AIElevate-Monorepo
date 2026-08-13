"""Connections API endpoints."""

from typing import Literal

from fastapi import APIRouter, Body, HTTPException, Path, Query, status
from library_ai_logging.logging_config import setup_logging
from pydantic import ValidationError

from app.managers.connections import ConnectionManager
from app.managers.exceptions import (
    ConnectionNotFoundException,
    ConnectionTestException,
    ConnectionTimeoutException,
    ConnectionUnavailableException,
    InvalidCredentialsException,
    OrganizationNotFoundException,
)
from app.models.connections import (
    Connection,
    ConnectionBatchGetRequest,
    ConnectionCreateRequest,
    ConnectionLastProcessedAtUpdate,
    ConnectionListResponse,
    TestConnectionResult,
)

# Initialize logger and manager
logger = setup_logging()
connections_manager = ConnectionManager()

router = APIRouter()


@router.post(
    "/connections", response_model=Connection, status_code=status.HTTP_201_CREATED
)
async def create_connection(connection: ConnectionCreateRequest):
    """Create a new connection."""
    logger.info("Received request to create connection")
    try:
        return await connections_manager.create_connection(connection)
    except OrganizationNotFoundException as e:
        logger.error(f"Organization not found: {e}")
        raise HTTPException(status_code=404, detail=str(e)) from e
    except ValueError as ve:
        logger.error(f"Invalid connection data: {ve}")
        raise HTTPException(status_code=422, detail=str(ve)) from ve
    except Exception as e:
        logger.exception("Unexpected error creating connection")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@router.get("/connections", response_model=ConnectionListResponse)
async def get_connections(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=1000),
    sort_by: str = Query("created_at"),
    sort_direction: Literal["asc", "desc"] = Query("desc"),
    size: int = Query(20, ge=1, le=1000),
):
    """Get all connections."""
    logger.info("Received request to list connections")
    try:
        return await connections_manager.get_all_connections(
            page=page,
            page_size=page_size,
            sort_by=sort_by,
            sort_direction=sort_direction,
            size=size,
        )
    except Exception as e:
        logger.exception(f"Error listing connections: {e}")
        raise HTTPException(status_code=500, detail="Failed to list connections") from e


@router.post("/connections/batch-get", response_model=ConnectionListResponse)
async def get_connections_by_ids(request: ConnectionBatchGetRequest):
    """Fetch multiple connections by ID in a single request.

    Store-agnostic bulk read (relational-data or Elasticsearch, per the same
    feature flag that governs writes). IDs are capped by the request model so a
    single query cannot silently truncate results; callers batch larger sets.
    """
    logger.info(f"Received request to fetch {len(request.ids)} connections by ID")
    try:
        return await connections_manager.get_connections_by_ids(request.ids)
    except Exception as e:
        logger.exception("Unexpected error fetching connections by ID")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@router.get("/connections/{id}", response_model=Connection)
async def get_connection(id: str = Path(..., description="ID of the connection")):
    """Get a connection by ID."""
    logger.info(f"Received request to fetch connection: {id}")
    try:
        return await connections_manager.get_connection(id)
    except ConnectionNotFoundException as ve:
        logger.error(f"Connection {id} not found: {ve}")
        raise HTTPException(status_code=404, detail=str(ve)) from ve
    except Exception as e:
        logger.exception("Unexpected error fetching connection")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@router.put("/connections/{id}", response_model=Connection)
async def update_connection(
    connection: ConnectionCreateRequest,
    id: str = Path(..., description="ID of the connection to update"),
):
    """Update a connection by ID."""
    logger.info(f"Received request to update connection: {id}")
    try:
        return await connections_manager.update_connection(id, connection)
    except OrganizationNotFoundException as e:
        logger.error(f"Organization not found: {e}")
        raise HTTPException(status_code=404, detail=str(e)) from e
    except ValueError as ve:
        logger.error(f"Failed to update connection {id}: {ve}")
        raise HTTPException(status_code=422, detail=str(ve)) from ve


@router.patch("/connections/{id}/last-processed-at", response_model=Connection)
async def update_connection_last_processed_at(
    update: ConnectionLastProcessedAtUpdate,
    id: str = Path(..., description="ID of the connection to update"),
):
    """Update a connection's last processed timestamp."""
    logger.info(f"Received request to update connection watermark: {id}")
    try:
        return await connections_manager.update_connection_last_processed_at(
            id,
            update.last_processed_at,
        )
    except ConnectionNotFoundException as e:
        logger.error(f"Connection {id} not found: {e}")
        raise HTTPException(status_code=404, detail=str(e)) from e
    except ValueError as ve:
        logger.error(f"Failed to update connection watermark {id}: {ve}")
        raise HTTPException(status_code=422, detail=str(ve)) from ve
    except Exception as e:
        logger.exception("Unexpected error updating connection watermark")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@router.delete("/connections/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_connection(
    id: str = Path(..., description="ID of the connection to delete"),
):
    """Delete a connection by ID."""
    logger.info(f"Received request to delete connection: {id}")
    try:
        await connections_manager.delete_connection(id)
    except ConnectionNotFoundException as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except Exception as e:
        logger.exception("Unexpected error deleting connection")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@router.post("/test-connection", response_model=TestConnectionResult)
async def test_connection(
    connection: ConnectionCreateRequest = Body(...),  # noqa: B008
):
    """Test a connection configuration."""
    logger.info("Received request to test connection config")
    try:
        return await connections_manager.test_connection(connection)
    except InvalidCredentialsException as e:
        raise HTTPException(status_code=401, detail=str(e)) from e
    except ConnectionNotFoundException as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except ConnectionTimeoutException as e:
        raise HTTPException(status_code=408, detail=str(e)) from e
    except ConnectionUnavailableException as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except ConnectionTestException as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except Exception as e:
        logger.exception("Unexpected connection test error")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@router.get(
    "/test-connection/{org_id}/{connection_id}",
    response_model=TestConnectionResult,
    summary="Test connection by ID and update organization health",
    operation_id="test_connection_by_id_with_org",
)
async def test_connection_by_id(
    org_id: str = Path(..., description="Organization ID in Elasticsearch"),
    connection_id: str = Path(..., description="Connection ID in Elasticsearch"),
):
    """Test a connection configuration by ID and update statuses."""
    logger.info(f"Testing connection: {connection_id} for org: {org_id}")
    try:
        return await connections_manager.test_connection_by_id(org_id, connection_id)
    except InvalidCredentialsException as e:
        raise HTTPException(status_code=401, detail=str(e)) from e
    except ConnectionNotFoundException as e:
        raise HTTPException(status_code=404, detail=str(e)) from e
    except ConnectionTimeoutException as e:
        raise HTTPException(status_code=408, detail=str(e)) from e
    except ConnectionUnavailableException as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except (ConnectionTestException, ValidationError) as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except Exception as e:
        logger.exception("Unexpected connection test error")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@router.get("/connection-settings")
async def get_connection_settings():
    """Get Connection Configuration Settings."""
    logger.info("Received request to get connection configuration settings.")
    try:
        return await connections_manager.get_connection_settings()
    except Exception as e:
        logger.exception("Failed to get connection settings")
        raise HTTPException(status_code=500, detail="Internal server error") from e

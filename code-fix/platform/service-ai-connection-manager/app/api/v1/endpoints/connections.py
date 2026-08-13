"""Connections API endpoints."""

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
)
from app.models.connections import (
    Connection,
    ConnectionCreateRequest,
    ConnectionListResponse,
    TestConnectionResult,
)

# Initialize logger and manager
logger = setup_logging("service-ai-connection-manager")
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
    except ValueError as ve:
        logger.error(f"Invalid connection data: {ve}")
        raise HTTPException(status_code=422, detail=str(ve)) from ve


@router.get("/connections", response_model=ConnectionListResponse)
async def get_connections(size: int = Query(20, gt=0, le=10000)):
    """Get all connections."""
    logger.info("Received request to list connections")
    try:
        return await connections_manager.get_all_connections(size)
    except Exception as e:
        logger.exception(f"Error listing connections: {e}")
        raise HTTPException(status_code=500, detail="Failed to list connections") from e


@router.get("/connections/{id}", response_model=Connection)
async def get_connection(id: str = Path(..., description="ID of the connection")):
    """Get a connection by ID."""
    logger.info(f"Received request to fetch connection: {id}")
    try:
        return await connections_manager.get_connection(id)
    except ConnectionNotFoundException as ve:
        logger.error(f"Connection {id} not found: {ve}")
        raise HTTPException(status_code=404, detail=str(ve)) from ve


@router.put("/connections/{id}", response_model=Connection)
async def update_connection(
    connection: ConnectionCreateRequest,
    id: str = Path(..., description="ID of the connection to update"),
):
    """Update a connection by ID."""
    logger.info(f"Received request to update connection: {id}")
    try:
        return await connections_manager.update_connection(id, connection)
    except ValueError as ve:
        logger.error(f"Failed to update connection {id}: {ve}")
        raise HTTPException(status_code=422, detail=str(ve)) from ve


@router.delete("/connections/{id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_connection(
    id: str = Path(..., description="ID of the connection to delete")
):
    """Delete a connection by ID."""
    logger.info(f"Received request to delete connection: {id}")
    await connections_manager.delete_connection(id)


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
        logger.error(f"Failed to test connection {id}: {e}")
        raise HTTPException(status_code=422, detail=str(e)) from e

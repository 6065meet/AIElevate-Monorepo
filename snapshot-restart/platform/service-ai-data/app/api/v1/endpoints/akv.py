# app/api/v1/endpoints/akv.py
"""Generic Azure Key Vault API endpoints for key-value operations."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from library_ai_logging.logging_config import setup_logging

from app.api.dependencies import get_akv_manager
from app.managers.akv_manager import AKVManager
from app.managers.elastic_connection_manager import ecm
from app.models.akv import KeyValue, MessageResponse

logger = setup_logging()
router = APIRouter()

AKVManagerDependency = Annotated[AKVManager, Depends(get_akv_manager)]


@router.get("/{key}")
async def get_key_value(
    key: str,
    akv_manager: AKVManagerDependency,
    use_cache: bool = Query(True, description="Whether to use cached value"),
) -> KeyValue:
    """Get a value by key from Azure Key Vault."""
    try:
        value = await akv_manager.get_value_async(key, use_cache=use_cache)

        if value is None:
            logger.warning(f"Key not found: {key}")
            raise HTTPException(status_code=404, detail=f"Key '{key}' not found")

        logger.info(f"Retrieved value for key '{key}'")
        return KeyValue(key=key, value=value)
    except HTTPException as e:
        logger.warning(f"Failed to retrieve key '{key}': {e.detail}")
        raise
    except Exception as e:
        logger.error(f"Error retrieving key '{key}': {str(e)}")
        raise HTTPException(
            status_code=500, detail=f"Internal error retrieving key '{key}'"
        ) from e


@router.post("")
async def set_key_value(
    payload: KeyValue, akv_manager: AKVManagerDependency
) -> MessageResponse:
    """Create or update a key-value pair in Azure Key Vault."""
    try:
        success = await akv_manager.set_value_async(payload.key, payload.value)

        if not success:
            logger.error(
                f"akv_manager.set_value returned False for key '{payload.key}'"
            )
            raise HTTPException(
                status_code=500, detail=f"Failed to store key '{payload.key}'"
            )

        logger.info(f"Successfully stored key-value pair for key '{payload.key}'")
        await ecm.invalidate_secret_cache(payload.key)
        return MessageResponse(message="Key-value pair stored successfully")
    except HTTPException as e:
        logger.warning(f"Failed to store key '{payload.key}': {e.detail}")
        raise
    except Exception as e:
        logger.error(f"Error storing key '{payload.key}': {str(e)}")
        raise HTTPException(
            status_code=500, detail=f"Internal error storing key '{payload.key}'"
        ) from e


@router.delete("/{key}")
async def delete_key_value(
    key: str, akv_manager: AKVManagerDependency
) -> MessageResponse:
    """Delete a key-value pair from Azure Key Vault."""
    try:
        # First check if the key exists
        existing_value = await akv_manager.get_value_async(key, use_cache=True)

        if existing_value is None:
            logger.warning(f"Key not found for deletion: {key}")
            raise HTTPException(status_code=404, detail=f"Key '{key}' not found")

        # Key exists, proceed with deletion
        success = await akv_manager.delete_value_async(key)

        if not success:
            logger.error(f"Failed to delete key '{key}'")
            raise HTTPException(status_code=500, detail=f"Failed to delete key '{key}'")

        logger.info(f"Successfully deleted key '{key}'")
        await ecm.invalidate_secret_cache(key)
        return MessageResponse(message="Key deleted successfully")
    except HTTPException as e:
        logger.warning(f"Failed to delete key '{key}': {e.detail}")
        raise
    except Exception as e:
        logger.error(f"Error deleting key '{key}': {str(e)}")
        raise HTTPException(
            status_code=500, detail=f"Internal error deleting key '{key}'"
        ) from e

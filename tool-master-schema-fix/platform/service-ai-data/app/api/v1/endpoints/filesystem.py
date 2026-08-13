"""API endpoints for filesystem access."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from library_ai_logging.logging_config import setup_logging

from app.api.dependencies import get_filesystem_manager
from app.managers.filesystem_manager import FilesystemManager

logger = setup_logging()
router = APIRouter()
FilesystemManagerDependency = Annotated[
    FilesystemManager, Depends(get_filesystem_manager)
]


@router.get("/retrieve-smb-data")
async def get_file(
    filesystem_manager: FilesystemManagerDependency,
    connection_id: str = Query(..., description="The connection ID for the SMB share"),
    path: str = Query(..., description="The relative path to the file on the share"),
):
    """Retrieve file content from an SMB share securely using connection_id."""
    cfg = await filesystem_manager.get_connection_config(connection_id)
    logger.info("Fetching connection %s", connection_id)

    await filesystem_manager.check_path_exists(connection_id, cfg, path)

    return StreamingResponse(
        filesystem_manager.stream_file(connection_id, cfg, path),
        media_type="application/octet-stream",
    )

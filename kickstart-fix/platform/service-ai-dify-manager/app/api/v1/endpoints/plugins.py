"""Plugin marketplace endpoints."""

from fastapi import APIRouter, HTTPException, UploadFile
from library_ai_logging.logging_config import setup_logging

from app.managers.plugins import PluginManager
from app.models.plugins import (
    PluginInstallRequest,
    PluginInstallResponse,
    PluginTaskStatusResponse,
    PluginUploadResponse,
)

# Initialize logger and manager
logger = setup_logging("service-ai-dify-manager")
plugin_manager = PluginManager()

router = APIRouter()


@router.post("/plugin/install", response_model=PluginInstallResponse)
async def install_plugins(request: PluginInstallRequest):
    """Initiate plugin installation via Dify Marketplace or Local Package."""
    logger.info(
        f"Received plugin install request: {request.plugin_unique_identifiers} "
        f"(from_local_pkg={request.from_local_pkg})"
    )

    try:
        if request.from_local_pkg:
            task_id = await plugin_manager.install_plugin_from_uploaded_pkg(
                request.plugin_unique_identifiers
            )
        else:
            task_id = await plugin_manager.install_plugin(
                request.plugin_unique_identifiers
            )
        logger.info(f"Received plugin install task id: {task_id} ")
        return PluginInstallResponse(task_id=task_id, all_installed=False)
    except Exception as e:
        logger.error(f"Plugin installation failed: {e}")
        raise HTTPException(status_code=400, detail=str(e)) from e


@router.get("/plugin/install/status/{task_id}", response_model=PluginTaskStatusResponse)
async def get_plugin_install_status(task_id: str):
    """Check the current status of a plugin installation task."""
    logger.info(f"Checking install status for plugin task: {task_id}")

    try:
        task_status = await plugin_manager.check_plugin_install_status(task_id)
        return PluginTaskStatusResponse(**task_status)
    except Exception as e:
        logger.error(f"Failed to fetch plugin task status: {e}")
        raise HTTPException(status_code=404, detail="Task not found") from e


@router.post("/plugin/installed", response_model=dict[str, bool])
async def check_plugins_installed(request: PluginInstallRequest):
    """Check which plugins from a list are installed."""
    logger.info(
        f"Checking if plugins are installed: \
        {request.plugin_unique_identifiers}"
    )

    try:
        result = await plugin_manager.check_plugins_installed(
            request.plugin_unique_identifiers
        )

        logger.info(
            f"Installed plugins returned by Dify: \
            {result}"
        )

        return result
    except Exception as e:
        logger.error(f"Error checking plugin installation statuses: {e}")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@router.post("/plugin/upload", response_model=PluginUploadResponse)
async def upload_plugin_package(file: UploadFile):
    """Upload a plugin package to Dify."""
    logger.info(f"Received plugin upload request: {file.filename}")

    try:
        file_bytes = await file.read()
        result = await plugin_manager.upload_plugin_package(file_bytes, file.filename)
        return PluginUploadResponse(**result)
    except Exception as e:
        logger.error(f"Plugin upload failed: {e}")
        raise HTTPException(status_code=400, detail=str(e)) from e

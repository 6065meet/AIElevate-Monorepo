"""Tools endpoints."""

from fastapi import APIRouter, Body, HTTPException, Path, Query
from library_ai_logging.logging_config import setup_logging
from pydantic import BaseModel

from app.managers.tools import ToolManager
from app.models.tools import (
    ExportedToolListResponse,
    Tool,
    ToolCreateRequest,
    ToolListResponse,
)

# Initialize logger and manager
logger = setup_logging("service-ai-mcp-tools-manager")
tools_manager = ToolManager()

router = APIRouter()


class DeleteResponse(BaseModel):
    """Response model for delete operations."""

    status: str


@router.post("/tools", response_model=Tool)
async def create_tool(tool: ToolCreateRequest):
    """Create a new tool."""
    logger.info("Received request to create tool")
    try:
        return await tools_manager.create_tool(tool)
    except ValueError as ve:
        logger.error(f"Invalid tool data: {ve}")
        raise HTTPException(status_code=422, detail=str(ve)) from ve


@router.get("/tools/export", response_model=ExportedToolListResponse)
async def export_tools():
    """Export all tools for MCP server."""
    logger.info("Received request to export tools")
    tools = await tools_manager.export_tools()
    return tools


@router.get("/tools/{doc_id}", response_model=Tool)
async def get_tool(doc_id: str):
    """Get a tool by ID."""
    logger.info(f"Received request to fetch tool: {doc_id}")
    try:
        tool = await tools_manager.get_tool(doc_id)
        return tool
    except ValueError as ve:
        logger.error(f"Tool {doc_id} not found: {ve}")
        raise HTTPException(status_code=404, detail=str(ve)) from ve


@router.get("/tools", response_model=ToolListResponse)
async def get_all_tools(size: int = Query(10, gt=0, le=10000)):
    """Get all tools."""
    logger.info("Received request to list tools")
    return await tools_manager.get_all_tools(size)


@router.put("/tools/{doc_id}", response_model=Tool)
async def update_tool(
    doc_id: str = Path(..., description="The ID of the tool to update"),
    tool: ToolCreateRequest = Body(...),  # noqa: B008
):
    """Update a tool by ID."""
    logger.info(f"Received request to update tool: {doc_id}")
    try:
        return await tools_manager.update_tool(doc_id, tool)
    except ValueError as ve:
        logger.error(f"Failed to update tool {doc_id}: {ve}")
        raise HTTPException(status_code=422, detail=str(ve)) from ve


@router.delete("/tools/{doc_id}", response_model=DeleteResponse)
async def delete_tool(
    doc_id: str = Path(..., description="The ID of the tool to delete")
):
    """Delete a tool by ID."""
    logger.info(f"Received request to delete tool: {doc_id}")
    await tools_manager.delete_tool(doc_id)
    return {"status": "success"}

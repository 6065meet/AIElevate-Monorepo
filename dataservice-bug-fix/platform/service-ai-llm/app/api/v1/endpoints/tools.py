"""API endpoint for tool management using MCPServiceClient."""

from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse
from library_ai_logging.logging_config import setup_logging

from app.services.mcp import MCPServiceClient

router = APIRouter()
logger = setup_logging("service-ai-llm")
tool_service = MCPServiceClient()


@router.get("/active-tools")
async def get_active_tools():
    """Get currently active tools directly from MCP server.

    Returns:
        JSONResponse: List of tools with metadata.

    """
    try:
        tools = await tool_service.prepare_mcp_tools()
        return JSONResponse(content={"tools": tools}, status_code=200)

    except Exception as e:
        logger.exception("Failed to retrieve tools")
        raise HTTPException(
            status_code=500, detail=f"Failed to retrieve tools: {str(e)}"
        ) from e

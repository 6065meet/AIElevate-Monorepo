"""API endpoints for handling GPT conversations."""

from fastapi import APIRouter, HTTPException, Query
from library_ai_logging.logging_config import setup_logging

from app.managers.gpt import GPTManager
from app.models.gpt_models import GPTRequest, GPTResponse

# Setup logging
logger = setup_logging("service-ai-llm")

router = APIRouter()
gpt_manager = GPTManager()


@router.post("/prompt", response_model=GPTResponse)
async def get_gpt_response(
    request: GPTRequest,
    mcp: bool = Query(False, description="Enable Model Context Protocol (MCP) tools"),
    think: bool = Query(False, description="Enable thinking mode for the response"),
):
    """Return a full GPT response for a given message.

    Args:
        request (GPTRequest): The request payload.
        mcp (bool): Whether to enable Model Context Protocol (MCP) tools.
        think (bool): Whether to enable thinking mode for the response.

    Returns:
        GPTResponse: The GPT-generated response.

    """
    try:
        gpt_response = await gpt_manager.handle_conversation(
            user_message=request.message,
            json_response=request.json_response,
            system_prompt=request.system_prompt,
            use_mcp=mcp,
            think=think,
        )
        return GPTResponse(response=gpt_response)

    except Exception as e:
        logger.exception(f"Error calling GPT: {str(e)}")
        raise HTTPException(
            status_code=500, detail="Error processing GPT response"
        ) from e


@router.post("/prompt-stream", response_model=GPTResponse)
async def get_gpt_stream_response(request: GPTRequest):
    """Return a full GPT response using streaming.

    Args:
        request (GPTRequest): The request payload.

    Returns:
        GPTResponse: The GPT-generated response.

    """
    try:
        gpt_response = await gpt_manager.stream_conversation_to_rest(
            request.message, mcp_enabled=False
        )
        return GPTResponse(response=gpt_response)

    except Exception as e:
        logger.exception(f"Streaming GPT error: {str(e)}")
        raise HTTPException(
            status_code=500, detail="Error processing GPT response"
        ) from e

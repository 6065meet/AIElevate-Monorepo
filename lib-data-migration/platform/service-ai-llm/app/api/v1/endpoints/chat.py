"""API endpoints for handling GPT conversations via WebSocket."""

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from library_ai_logging.logging_config import setup_logging

from app.managers.gpt import GPTManager

logger = setup_logging("service-ai-llm")

router = APIRouter()
gpt_manager = GPTManager()


@router.websocket("")
async def chat_with_gpt(websocket: WebSocket):
    """Handle a WebSocket-based GPT conversation with real-time streaming.

    Args:
        websocket (WebSocket): WebSocket connection from the client.

    """
    await websocket.accept()

    try:
        while True:
            user_message = await websocket.receive_text()
            await gpt_manager.stream_conversation_to_websocket(user_message, websocket)

    except WebSocketDisconnect:
        logger.info("WebSocket client disconnected.")
    except Exception as e:
        logger.exception(f"WebSocket error: {str(e)}")
        await websocket.close(reason=str(e))

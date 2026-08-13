"""API endpoints for OpenAI-compatible chat completions."""

import json
from typing import Any

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse, StreamingResponse

from app.managers.completions import CompletionsManager

router = APIRouter()
_manager = CompletionsManager()


@router.post("")  # mounted under /api/v1/completions
async def chat_completions(body: dict[str, Any]):
    """POST /api/v1/completions (non-streaming endpoint)."""
    if "messages" not in body:
        raise HTTPException(status_code=400, detail="`messages` field is required")
    if body.get("stream") is True:
        raise HTTPException(
            status_code=400, detail="Use /stream for streaming responses"
        )
    try:
        result = await _manager.chat(body)
        return JSONResponse(result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.post("/stream")  # becomes /api/v1/completions/stream
async def chat_completions_stream(body: dict[str, Any], request: Request):
    """POST /api/v1/completions/stream (streaming endpoint)."""
    if "messages" not in body:
        raise HTTPException(status_code=400, detail="`messages` field is required")

    async def event_gen():
        try:
            # Wrap construction to catch synchronous exceptions
            agen = _manager.stream(body)

            # Iterate and forward chunks; catch mid-iteration errors
            async for line in agen:
                if await request.is_disconnected():
                    break
                yield line
        except Exception as e:
            # Emit SSE error event + message; keep HTTP 200
            yield "event: error\n"
            yield f'data: {json.dumps({"error": {"message": str(e)}})}\n\n'
        finally:
            # Ensure the stream always terminates
            yield "data: [DONE]\n\n"

    return StreamingResponse(event_gen(), media_type="text/event-stream")

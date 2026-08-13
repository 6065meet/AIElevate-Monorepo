"""OpenAI-compatible chat completions manager."""

import json
import logging
import time
from collections.abc import AsyncIterator
from typing import Any

from app.core.config import settings
from app.services.gpt import GPTServiceClient

logger = logging.getLogger("service-ai-llm")


class CompletionsManager:
    """OpenAI-compatible chat completions manager.

    - Non-streaming: aggregates streamed chunks from vLLM into a single message.
    - Streaming: yields SSE-style chunks compatible with OpenAI chat stream shape.
    - No tool orchestration here (kept in service-ai-haystack).
    """

    def __init__(self, svc: GPTServiceClient | None = None):
        """Initialize the CompletionsManager."""
        self.svc = svc or GPTServiceClient()

    async def chat(self, payload: dict[str, Any]) -> dict[str, Any]:
        """POST /v1/chat/completions (non-streaming facade).

        We use vLLM streaming under the hood and aggregate the text here.
        """
        try:
            model = payload.get("model", settings.GPT_MODEL_NAME)
            messages = payload["messages"]
            temperature = payload.get("temperature", settings.GPT_TEMPERATURE)
            max_tokens = payload.get("max_tokens", settings.GPT_MAX_TOKENS)
            tools = payload.get("tools")
            tool_choice = payload.get("tool_choice")
            response_format = payload.get("response_format")

            # Stream internally for best TTFT and aggregate locally.
            response_stream = await self.svc.send_chat_completion(
                messages=messages,
                stream=True,
                tools=tools,
                tool_choice=tool_choice,
                temperature=temperature,
                max_tokens=max_tokens,
                response_format=response_format,
            )

            full_text = ""
            async for chunk in response_stream:
                try:
                    delta = chunk.choices[0].delta.content
                except Exception:
                    delta = None
                if delta:
                    full_text += delta

            now = int(time.time())
            return {
                "id": f"chatcmpl-{now}",
                "model": model,
                "created": now,
                "choices": [
                    {
                        "index": 0,
                        "message": {
                            "role": "assistant",
                            "content": full_text,
                            "tool_calls": [],  # orchestration is not performed here
                        },
                        "finish_reason": "stop",
                    }
                ],
                # Populate usage if you compute tokens upstream; None for now.
                "usage": {
                    "prompt_tokens": None,
                    "completion_tokens": None,
                    "total_tokens": None,
                },
            }

        except Exception as e:
            logger.exception("chat completion failed: %s", str(e))
            # Let the API layer return 500 with this detail
            raise

    async def stream(self, payload: dict[str, Any]) -> AsyncIterator[str]:
        r"""POST /v1/chat/completions/stream (SSE).

        Yields lines like:  data: {...}\n\n
        """
        try:
            messages = payload["messages"]
            temperature = payload.get("temperature", settings.GPT_TEMPERATURE)
            max_tokens = payload.get("max_tokens", settings.GPT_MAX_TOKENS)
            tools = payload.get("tools")
            tool_choice = payload.get("tool_choice")

            response_stream = await self.svc.send_chat_completion(
                messages=messages,
                stream=True,
                tools=tools,
                tool_choice=tool_choice,
                temperature=temperature,
                max_tokens=max_tokens,
            )

            async for chunk in response_stream:
                delta_text = ""
                try:
                    if chunk.choices and chunk.choices[0].delta.content:
                        delta_text = chunk.choices[0].delta.content
                except Exception:
                    delta_text = ""

                payload = {"choices": [{"delta": {"content": delta_text}}]}
                yield f"data: {json.dumps(payload)}\n\n"

            yield "data: [DONE]\n\n"

        except Exception as e:
            logger.exception("chat stream failed: %s", str(e))
            # Encode the error as an SSE line before terminating
            err = {"error": {"message": str(e)}}
            yield f"data: {json.dumps(err)}\n\n"
            yield "data: [DONE]\n\n"
            return

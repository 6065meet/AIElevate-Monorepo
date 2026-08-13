"""GPT Service Client."""

import json
import logging
import time

from openai import AsyncOpenAI

from app.core.config import settings
from app.utils.metrics import metrics_collector

logger = logging.getLogger("service-ai-llm")


class GPTServiceClient:
    """Service layer for managing AsyncOpenAI client and handling chat operations."""

    def __init__(
        self,
        api_key: str = settings.CHAT_OPENAI_API_KEY,
        endpoint: str = settings.VLLM_API_URL,
        model_name: str = settings.GPT_MODEL_NAME,
        temperature: float = settings.GPT_TEMPERATURE,
        max_tokens: int = settings.GPT_MAX_TOKENS,
    ):
        """Initialize the GPTServiceClient."""
        self.client = AsyncOpenAI(base_url=endpoint, api_key=api_key)
        self.model_name = model_name
        self.temperature = temperature
        self.max_tokens = max_tokens

    async def send_chat_completion(
        self, 
        messages: list[dict], 
        stream: bool = False, 
        mcp_enabled: bool = False,
        **kwargs
    ) -> any:
        """Send a chat completion request to the LLM.

        Args:
            messages (list): The chat history/messages to send.
            stream (bool): Whether to enable streaming.
            mcp_enabled (bool): Whether MCP tools are enabled.
            kwargs: Additional optional payload parameters.

        Returns:
            The LLM response (stream or full response).

        """
        payload = {
            "model": self.model_name,
            "messages": messages,
            "temperature": self.temperature,
            "max_tokens": self.max_tokens,
            "stream": stream,
        }

        # Merge additional payload keys
        payload.update(kwargs)

        logger.debug(f"Sending payload to LLM: {json.dumps(payload, indent=2)}")
        
        # Determine request type based on whether tools are present
        request_type = "tool_completion" if kwargs.get("tools") else "completion"
        
        # Time the VLLM request
        async with metrics_collector.time_vllm_request(
            model_name=self.model_name,
            mcp_enabled=mcp_enabled,
            request_type=request_type,
            stream_mode=stream,
        ):
            return await self.client.chat.completions.create(**payload)

    async def stream_to_websocket(
        self, user_message: str, websocket, mcp_enabled: bool = False
    ) -> None:
        """Stream a GPT response to a WebSocket connection.

        Args:
            user_message (str): The user input.
            websocket: The active WebSocket connection.
            mcp_enabled (bool): Whether MCP tools are enabled.

        """
        try:
            stream_start_time = time.time()
            first_token_time = None
            
            response = await self.send_chat_completion(
                messages=[
                    {"role": "system", "content": "You are a helpful assistant."},
                    {"role": "user", "content": user_message},
                ],
                stream=True,
                mcp_enabled=mcp_enabled,
            )

            async for chunk in response:
                if chunk.choices and chunk.choices[0].delta.content:
                    # Record time to first token
                    if first_token_time is None:
                        first_token_time = time.time()
                        time_to_first_token = first_token_time - stream_start_time
                        metrics_collector.record_stream_first_token(
                            model_name=self.model_name,
                            mcp_enabled=mcp_enabled,
                            duration=time_to_first_token,
                        )
                    
                    chunk_message = chunk.choices[0].delta.content
                    await websocket.send_text(
                        json.dumps(
                            {
                                "reply": chunk_message,
                                "is_final_chunk": False,
                            }
                        )
                    )

            await websocket.send_text(json.dumps({"is_final_chunk": True}))
            
            # Record total stream duration
            total_duration = time.time() - stream_start_time
            metrics_collector.record_stream_total_duration(
                model_name=self.model_name,
                mcp_enabled=mcp_enabled,
                duration=total_duration,
            )

        except Exception as e:
            logger.exception(f"Streaming error: {str(e)}")
            await websocket.close(reason=str(e))

    async def stream_to_rest(
        self, user_message: str, mcp_enabled: bool = False
    ) -> str:
        """Stream a GPT response via REST and return the full text.

        Args:
            user_message (str): The user input.
            mcp_enabled (bool): Whether MCP tools are enabled.

        Returns:
            str: The complete response from the model.

        """
        try:
            stream_start_time = time.time()
            first_token_time = None
            
            response = await self.send_chat_completion(
                messages=[
                    {"role": "system", "content": "You are a helpful assistant."},
                    {"role": "user", "content": user_message},
                ],
                stream=True,
                mcp_enabled=mcp_enabled,
            )

            full_response = ""
            async for chunk in response:
                if chunk.choices and chunk.choices[0].delta.content:
                    # Record time to first token
                    if first_token_time is None:
                        first_token_time = time.time()
                        time_to_first_token = first_token_time - stream_start_time
                        metrics_collector.record_stream_first_token(
                            model_name=self.model_name,
                            mcp_enabled=mcp_enabled,
                            duration=time_to_first_token,
                        )
                    
                    full_response += chunk.choices[0].delta.content

            # Record total stream duration
            total_duration = time.time() - stream_start_time
            metrics_collector.record_stream_total_duration(
                model_name=self.model_name,
                mcp_enabled=mcp_enabled,
                duration=total_duration,
            )
            
            return full_response

        except Exception as e:
            logger.exception(f"Streaming error: {str(e)}")
            return f"Error: {str(e)}"

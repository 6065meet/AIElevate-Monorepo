"""Unified LLM Service Client for service-ai-llm API."""

import json
from collections.abc import AsyncIterator
from typing import Any

from httpx import HTTPStatusError, RequestError, TimeoutException
from library_ai_api_client.api_client import APIClient
from library_ai_logging.logging_config import setup_logging


class LLMServiceUnavailable(Exception):
    """Raised when LLM service is unavailable due to connection or timeout errors."""

    pass


class LLMServiceClient:
    """Unified async client for communicating with the service-ai-llm API.

    Existing endpoints:
      POST /prompt
      POST /prompt-stream

    New OpenAI-compatible endpoints:
      POST {completions_base}                -> /api/v1/completions
      POST {completions_base}/stream         -> /api/v1/completions/stream (SSE)
    """

    # ----------------------------
    # Init / teardown
    # ----------------------------
    def __init__(
        self,
        base_url: str,
        service_name: str = "llm-service-client",
        *,
        completions_base: str = "/api/v1/chat/completions",
    ):
        """Initialize the LLM service client.

        Args:
            base_url: Base URL of service-ai-llm (e.g., http://llm:8000).
            service_name: Logger name.
            completions_base: Mount point for the OpenAI-compatible endpoints.
                              Defaults to '/api/v1/chat/completions'.

        """
        self.base_url = base_url.rstrip("/")
        self.logger = setup_logging(service_name)
        self.client = APIClient(base_url=self.base_url)
        self.completions_base = completions_base.rstrip("/")

    async def close(self):
        """Close the underlying HTTP client."""
        await self.client.close()

    # ----------------------------
    # Low-level wrappers
    # ----------------------------
    async def _request(
        self,
        method: str,
        endpoint: str,
        *,
        params: dict[str, Any] | None = None,
        data: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        try:
            self.logger.debug(
                f"{method.upper()} {endpoint} | params={params} | payload={data}"
            )
            http_method = getattr(self.client, method)
            resp = await http_method(
                endpoint, params=params, data=data, headers=headers
            )
            self.logger.debug(f"Response status: {resp.status_code}")
            return resp.json()
        except (TimeoutException, RequestError) as ex:
            self.logger.error(f"LLM service request failed: {ex}")
            raise LLMServiceUnavailable(f"Failed to contact {endpoint}") from ex
        except HTTPStatusError as he:
            self.logger.error(
                f"HTTP error on {method.upper()} {endpoint}: {he.response.text}"
            )
            raise

    async def _sse_stream(
        self,
        endpoint: str,
        *,
        body: dict[str, Any],
        parse_json: bool = True,
    ) -> AsyncIterator[Any]:
        """Define Internal helper to consume an SSE endpoint and yield events.

        Yields either raw 'data: ...' text lines or parsed JSON objects (if parse_json=True).
        Converts server 'data: [DONE]' into StopIteration and passes through 'event: ...' lines.
        """ # noqa
        try:
            headers = {
                "Accept": "text/event-stream",
                "Cache-Control": "no-cache",
            }
            async with self.client.stream(
                "POST",
                endpoint,
                data=body,
                headers=headers,
            ) as resp:
                resp.raise_for_status()
                async for line in resp.aiter_lines():
                    if not line:
                        continue
                    # Pass-through explicit event lines (e.g., "event: error")
                    if line.startswith("event:"):
                        yield line
                        continue
                    if not line.startswith("data:"):
                        # Non-standard line; surface as-is
                        yield line
                        continue

                    payload = line[len("data:") :].strip()
                    if payload == "[DONE]":
                        break
                    if parse_json:
                        try:
                            yield json.loads(payload)
                        except json.JSONDecodeError:
                            # If a backend ever sends non-JSON data chunks, surface raw
                            yield payload
                    else:
                        yield f"data: {payload}"
        except (TimeoutException, RequestError) as ex:
            self.logger.error(f"SSE stream failed: {ex}")
            raise LLMServiceUnavailable(f"Failed to stream {endpoint}") from ex
        except HTTPStatusError:
            # Bubble up 4xx/5xx with body captured by APIClient
            raise

    # ----------------------------
    # Existing high-level methods
    # ----------------------------
    async def prompt(
        self,
        message: str,
        *,
        json_response: bool = False,
        system_prompt: str | None = None,
        mcp: bool = False,
        think: bool = False,
        return_raw: bool = False,
    ) -> str | dict[str, Any]:
        """Call POST /prompt endpoint."""
        body = {
            "message": message,
            "json_response": json_response,
            "system_prompt": system_prompt,
        }
        params = {"mcp": str(mcp).lower(), "think": str(think).lower()}
        data = await self._request("post", "/prompt", params=params, data=body)
        if return_raw:
            return data
        return data.get("response", "")

    async def prompt_json(
        self,
        message: str,
        *,
        system_prompt: str | None = None,
        mcp: bool = False,
        think: bool = False,
        return_raw: bool = False,
    ) -> str | dict[str, Any]:
        """Call POST /prompt with json_response=True."""
        return await self.prompt(
            message,
            json_response=True,
            system_prompt=system_prompt,
            mcp=mcp,
            think=think,
            return_raw=return_raw,
        )

    async def prompt_with_system(
        self,
        system_prompt: str,
        user_message: str,
        *,
        json_response: bool = False,
        mcp: bool = False,
        think: bool = False,
        return_raw: bool = False,
    ) -> str | dict[str, Any]:
        """Call POST /prompt with a custom system prompt."""
        return await self.prompt(
            user_message,
            json_response=json_response,
            system_prompt=system_prompt,
            mcp=mcp,
            think=think,
            return_raw=return_raw,
        )

    async def prompt_stream(
        self,
        message: str,
        *,
        system_prompt: str | None = None,
        return_raw: bool = False,
    ) -> str | dict[str, Any]:
        """Call POST /prompt-stream endpoint."""
        body = {
            "message": message,
            "json_response": False,
            "system_prompt": system_prompt,
        }
        data = await self._request("post", "/prompt-stream", data=body)
        if return_raw:
            return data
        return data.get("response", "")

    # ----------------------------
    # NEW: OpenAI-compatible Chat Completions
    # ----------------------------
    async def chat_completions(
        self,
        messages: list[dict[str, Any]],
        *,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
        tools: list[dict[str, Any]] | None = None,
        tool_choice: str | dict[str, Any] | None = None,
        response_format: dict[str, Any] | None = None,
        return_raw: bool = False,
    ) -> dict[str, Any] | str:
        """Call POST {completions_base} (non-streaming aggregation).

        Returns:
            - Full OpenAI-style JSON if return_raw=True.
            - Otherwise the assistant message content string.

        """
        body: dict[str, Any] = {
            "messages": messages,
        }
        # Only include optional fields if provided to avoid server-side defaults
        if model is not None:
            body["model"] = model
        if temperature is not None:
            body["temperature"] = temperature
        if max_tokens is not None:
            body["max_tokens"] = max_tokens
        if tools is not None:
            body["tools"] = tools
        if tool_choice is not None:
            body["tool_choice"] = tool_choice
        if response_format is not None:
            body["response_format"] = response_format

        data = await self._request("post", f"{self.completions_base}", data=body)
        if return_raw:
            return data
        # Extract the aggregated assistant content (matches your manager behavior)
        try:
            return data["choices"][0]["message"]["content"] or ""
        except Exception:
            return ""

    async def chat_completions_stream(
        self,
        messages: list[dict[str, Any]],
        *,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
        tools: list[dict[str, Any]] | None = None,
        tool_choice: str | dict[str, Any] | None = None,
        parse_json: bool = True,
    ) -> AsyncIterator[Any]:
        """Call POST {completions_base}/stream (SSE).

        Yields:
            If parse_json=True (default):
                - Parsed JSON objects for each 'data: {...}' line.
                - The literal 'event: error' line if the server emits one.
            If parse_json=False:
                - Raw SSE text lines (including 'event:' and 'data:' lines).

        Notes:
            - Stream terminates on 'data: [DONE]'.
            - If the server emits an error event, you'll receive:
                "event: error" and then 'data: {"error":{"message":"..."}}'

        """
        body: dict[str, Any] = {
            "messages": messages,
        }
        if model is not None:
            body["model"] = model
        if temperature is not None:
            body["temperature"] = temperature
        if max_tokens is not None:
            body["max_tokens"] = max_tokens
        if tools is not None:
            body["tools"] = tools
        if tool_choice is not None:
            body["tool_choice"] = tool_choice

        async for evt in self._sse_stream(
            f"{self.completions_base}/stream",
            body=body,
            parse_json=parse_json,
        ):
            yield evt

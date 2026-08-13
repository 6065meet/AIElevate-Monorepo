"""Business logic layer for handling GPT conversations and tool workflows."""

import logging
from typing import Any

from app.core.config import settings
from app.services.gpt import GPTServiceClient
from app.services.mcp import MCPServiceClient
from app.utils.tool_parser import extract_xml_tool_calls

logger = logging.getLogger("service-ai-llm")

TOOL_CALL_MAX_ITERATIONS = settings.TOOL_CALL_MAX_ITERATIONS


class GPTManager:
    """Business logic layer for handling GPT conversations and tool workflows."""

    def __init__(self):
        """Initialize the GPTManager."""
        self.llm_client = GPTServiceClient()
        self.mcp_client = MCPServiceClient()

    async def handle_conversation(
        self,
        user_message: str,
        json_response: bool = False,
        system_prompt: str = "You are a helpful AI assistant.",
        use_mcp: bool = False,
        think: bool = False,
    ) -> str:
        """Handle full GPT interaction with optional MCP tool usage.

        Args:
            user_message (str): Input from the user.
            json_response (bool): Force JSON-formatted output.
            system_prompt (str): Initial system prompt.
            use_mcp (bool): Whether to enable tool usage.
            think (bool): Whether to allow recursive reasoning.

        Returns:
            str: Final LLM response.

        """
        try:
            user_message += " /no_think" if not think else ""

            messages = [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message},
            ]

            payload = {
                "model": settings.GPT_MODEL_NAME,
                "messages": messages,
                "max_tokens": settings.GPT_MAX_TOKENS,
                "temperature": settings.GPT_TEMPERATURE,
                "stream": False,
            }

            if json_response:
                payload["response_format"] = {"type": "json_object"}

            if use_mcp:
                try:
                    tools = await self.mcp_client.prepare_mcp_tools()
                    payload.update(
                        {
                            "tools": tools,
                            "tool_choice": "auto",
                        }
                    )
                    return await self._process_with_tools(payload)
                except Exception as e:
                    logger.error(f"MCP tool integration failed: {str(e)}")
                    raise RuntimeError(f"MCP tool processing error: {str(e)}") from e

            response = await self.llm_client.send_chat_completion(
                messages=messages, mcp_enabled=use_mcp
            )
            content = response.choices[0].message.content or ""
            if not json_response:
                return content.removeprefix("<think>\n\n</think>\n\n")
            return content

        except RuntimeError:
            raise
        except ValueError as e:
            logger.error(f"Validation error: {str(e)}")
            raise ValueError(f"Invalid input: {str(e)}") from e
        except Exception as e:
            logger.exception(f"Unexpected GPT error: {str(e)}")
            raise Exception(f"AI processing error: {str(e)}") from e

    async def _process_with_tools(self, payload: dict[str, Any]) -> str:
        """Process an LLM interaction with iterative tool calls.

        Args:
            payload (dict): Chat completion payload.

        Returns:
            str: Final response.

        """
        for iteration in range(1, TOOL_CALL_MAX_ITERATIONS + 1):
            try:
                response = await self.llm_client.send_chat_completion(
                    messages=payload["messages"],
                    tools=payload.get("tools"),
                    tool_choice=payload.get("tool_choice"),
                    mcp_enabled=True,
                )

                message = response.choices[0].message
                content = message.content or ""

                xml_tool_calls = extract_xml_tool_calls(content)
                if xml_tool_calls:
                    logger.info(f"Detected {len(xml_tool_calls)} XML tool calls")
                    message.tool_calls = xml_tool_calls

                if hasattr(message, "tool_calls") and message.tool_calls:
                    logger.info(f"Processing {len(message.tool_calls)} tool calls")

                    tool_responses = await self.mcp_client.execute_all_tool_calls(
                        message.tool_calls
                    )

                    payload["messages"].append(
                        self.mcp_client.create_assistant_message(
                            content, message.tool_calls
                        )
                    )
                    payload["messages"].extend(tool_responses)
                else:
                    return content
            except Exception as e:
                logger.exception(f"Tool processing failed at iteration {iteration}")
                return f"SYSTEM ERROR: {str(e)}"

        return "Maximum tool iterations reached without final answer"

    async def stream_conversation_to_websocket(
        self, user_message: str, websocket, mcp_enabled: bool = False
    ) -> None:
        """Stream GPT response to a WebSocket.

        Args:
            user_message (str): Input message from user.
            websocket: WebSocket connection to send results to.
            mcp_enabled (bool): Whether MCP tools are enabled.

        """
        await self.llm_client.stream_to_websocket(
            user_message, websocket, mcp_enabled=mcp_enabled
        )

    async def stream_conversation_to_rest(
        self, user_message: str, mcp_enabled: bool = False
    ) -> str:
        """Stream GPT response via REST and return full result.

        Args:
            user_message (str): Input message from user.
            mcp_enabled (bool): Whether MCP tools are enabled.

        Returns:
            str: Aggregated LLM response.

        """
        return await self.llm_client.stream_to_rest(
            user_message, mcp_enabled=mcp_enabled
        )

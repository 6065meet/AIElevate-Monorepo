"""AgentRunner for structured LLM orchestration with tool calling support."""

import json
import logging
from dataclasses import dataclass
from json import JSONDecodeError
from typing import Any, Callable, Dict, List, Optional, Type, Union

from jsonschema import validate as js_validate
from pydantic import BaseModel

from .llm_client import LLMClientQwen3Azure
from .debug_bundles import write_debug_bundle
from .json_utils import to_json

logger = logging.getLogger(__name__)


@dataclass
class StepResult:
    """Result of a structured step.
    
    Attributes:
        model: Pydantic object (when successful)
        raw_text: Raw model response string
        parsed: Dict parsed from raw_text
    """
    model: BaseModel
    raw_text: str
    parsed: Dict[str, Any]


@dataclass
class ToolEnabledStepResult:
    """Result of a tool-enabled step with tool calling history.
    
    Attributes:
        model: Pydantic object (when successful and model_cls provided)
        raw_text: Final model response string
        parsed: Dict parsed from raw_text (when parse succeeds)
        tool_calls_made: List of tool calls executed
        iterations: Number of tool calling iterations
    """
    model: Optional[BaseModel]
    raw_text: str
    parsed: Optional[Dict[str, Any]]
    tool_calls_made: List[Dict[str, Any]]
    iterations: int


class AgentRunner:
    """Wrapper for prompt assembly, JSON validation, and tool calling."""

    def __init__(self, llm_client: Optional[LLMClientQwen3Azure] = None):
        """Initialize AgentRunner.
        
        Args:
            llm_client: LLM client instance (creates default if None)
        """
        self.llm_client = llm_client or LLMClientQwen3Azure()

    def run_structured_step(
        self,
        *,
        claim_id: Any,
        step_name: str,
        system_prompt: str,
        user_payload: Union[Dict[str, Any], str],
        model_cls: Type[BaseModel],
        temperature: float = 0.0,
        max_tokens: Optional[int] = None,
        extra_debug: Optional[Dict[str, Any]] = None,
    ) -> StepResult:
        """Run structured LLM step with schema validation.
        
        Args:
            claim_id: Claim identifier for debug tracking
            step_name: Step name for debug bundles
            system_prompt: System prompt
            user_payload: User content (dict or string)
            model_cls: Pydantic model for response validation
            temperature: Sampling temperature
            max_tokens: Max completion tokens
            extra_debug: Additional debug metadata
            
        Returns:
            StepResult with validated model instance
        """
        schema = model_cls.model_json_schema()

        user_content = to_json(user_payload) if isinstance(user_payload, dict) else user_payload

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ]

        raw_text: Optional[str] = None
        parsed: Any = None
        validation_error: Optional[str] = None

        def _looks_like_json_object(s: Optional[str]) -> bool:
            if not s:
                return False
            t = s.lstrip()
            return t.startswith("{")

        try:
            raw_text = self.llm_client.chat_completion(
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                response_schema=schema,
            )

            if not raw_text:
                raise RuntimeError("Empty model response")

            if not _looks_like_json_object(raw_text):
                snippet = raw_text.strip().replace("\n", " ")[:300]
                raise RuntimeError(f"Non-JSON model response: {snippet}")

            try:
                parsed = json.loads(raw_text)
            except JSONDecodeError as e:
                snippet = raw_text.strip().replace("\n", " ")[:300]
                raise RuntimeError(f"Invalid JSON from model: {e}. Snippet: {snippet}") from e

            js_validate(instance=parsed, schema=schema)
            model_obj = model_cls.model_validate(parsed)

            write_debug_bundle(
                claim_id=claim_id,
                step_name=step_name,
                system_prompt=system_prompt,
                user_content=user_content,
                user_payload=user_payload,
                raw_model_text=raw_text,
                parsed=parsed,
                validation_error=None,
                model_name=getattr(self.llm_client, "model", None),
                extra=extra_debug,
            )
            return StepResult(model=model_obj, raw_text=raw_text, parsed=parsed)

        except Exception as e:
            validation_error = f"{type(e).__name__}: {e}"
            write_debug_bundle(
                claim_id=claim_id,
                step_name=step_name,
                system_prompt=system_prompt,
                user_content=user_content,
                user_payload=user_payload,
                raw_model_text=raw_text,
                parsed=parsed,
                validation_error=validation_error,
                model_name=getattr(self.llm_client, "model", None),
                extra=extra_debug,
            )
            raise

    def run_tool_enabled_step(
        self,
        *,
        claim_id: Any,
        step_name: str,
        system_prompt: str,
        user_payload: Union[Dict[str, Any], str],
        tools: List[Dict[str, Any]],
        tool_executor: Callable[[str, Dict[str, Any]], Any],
        model_cls: Optional[Type[BaseModel]] = None,
        max_tool_iterations: int = 5,
        temperature: float = 0.0,
        max_tokens: Optional[int] = None,
        extra_debug: Optional[Dict[str, Any]] = None,
    ) -> ToolEnabledStepResult:
        """Run step with tool calling support.
        
        Args:
            claim_id: Claim identifier for debug tracking
            step_name: Step name for debug bundles
            system_prompt: System prompt
            user_payload: User content (dict or string)
            tools: List of tool definitions (OpenAI format)
            tool_executor: Callback function(tool_name, tool_args) -> result
            model_cls: Optional Pydantic model for final validation
            max_tool_iterations: Maximum tool calling iterations
            temperature: Sampling temperature
            max_tokens: Max completion tokens
            extra_debug: Additional debug metadata
            
        Returns:
            ToolEnabledStepResult with model, raw_text, parsed, tool_calls_made, iterations
        """
        user_content = to_json(user_payload) if isinstance(user_payload, dict) else user_payload

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ]

        tool_calls_made: List[Dict[str, Any]] = []
        iteration = 0
        raw_text: Optional[str] = None
        parsed: Optional[Dict[str, Any]] = None

        try:
            logger.info(f"[{step_name}] Starting tool-enabled step (max {max_tool_iterations} iterations)")
            
            for iteration in range(1, max_tool_iterations + 1):
                logger.info(f"[{step_name}] Iteration {iteration}: Calling LLM with {len(tools)} tools")
                
                try:
                    response = self.llm_client.client.chat.completions.create(
                        model=self.llm_client.model,
                        messages=messages,
                        tools=tools,
                        tool_choice="auto",
                        temperature=temperature,
                        max_tokens=max_tokens,
                        timeout=120,
                    )
                except Exception as e:
                    logger.error(f"[{step_name}] API call failed in iteration {iteration}: {e}")
                    raise

                message = response.choices[0].message
                raw_text = message.content or ""

                # Check for tool calls
                if not message.tool_calls:
                    logger.info(f"[{step_name}] No tool calls - final response received")
                    break

                logger.info(f"[{step_name}] LLM requested {len(message.tool_calls)} tool call(s)")

                # Append assistant message with tool_calls
                messages.append({
                    "role": "assistant",
                    "content": message.content,
                    "tool_calls": [
                        {
                            "id": tc.id,
                            "type": "function",
                            "function": {
                                "name": tc.function.name,
                                "arguments": tc.function.arguments,
                            },
                        }
                        for tc in message.tool_calls
                    ],
                })

                # Execute each tool call
                for tool_call in message.tool_calls:
                    function_name = tool_call.function.name
                    try:
                        function_args = json.loads(tool_call.function.arguments)
                        logger.info(f"[{step_name}] Executing tool: {function_name}")
                    except json.JSONDecodeError as e:
                        logger.warning(f"[{step_name}] Invalid JSON args for {function_name}: {e}")
                        function_args = {}
                        tool_result = {"error": f"Invalid JSON arguments: {e}"}
                    else:
                        try:
                            tool_result = tool_executor(function_name, function_args)
                            result_summary = str(tool_result)[:100] if tool_result else "None"
                            logger.info(f"[{step_name}] Tool {function_name} returned: {result_summary}...")
                        except Exception as e:
                            logger.error(f"[{step_name}] Tool {function_name} execution failed: {e}")
                            tool_result = {"error": f"Tool execution failed: {e}"}

                    # Log tool call
                    tool_calls_made.append({
                        "iteration": iteration,
                        "tool_name": function_name,
                        "arguments": function_args,
                        "result": tool_result,
                    })

                    # Append tool result to conversation
                    messages.append({
                        "role": "tool",
                        "tool_call_id": tool_call.id,
                        "name": function_name,
                        "content": json.dumps(tool_result) if not isinstance(tool_result, str) else tool_result,
                    })

            logger.info(f"[{step_name}] Tool calling completed after {iteration} iteration(s)")
            logger.info(f"[{step_name}] Total tool calls made: {len(tool_calls_made)}")

            # Get structured output if model_cls provided
            if model_cls is not None:
                schema = model_cls.model_json_schema()
                
                # If response isn't JSON, make final call with structured output
                if not raw_text or not raw_text.strip().startswith("{"):
                    logger.info(f"[{step_name}] Requesting final structured output")
                    
                    # Truncate conversation to avoid timeout
                    truncated_messages = [
                        messages[0],  # system prompt
                        messages[1],  # original user payload
                        {
                            "role": "user",
                            "content": f"You executed {len(tool_calls_made)} tool calls and gathered evidence. Based on all the evidence, provide your final result as a valid JSON object."
                        }
                    ]
                    
                    try:
                        final_response = self.llm_client.client.chat.completions.create(
                            model=self.llm_client.model,
                            messages=truncated_messages,
                            temperature=temperature,
                            max_tokens=max_tokens,
                            timeout=120,
                            response_format={
                                "type": "json_schema",
                                "json_schema": {
                                    "name": "final_result",
                                    "strict": True,
                                    "schema": schema,
                                },
                            },
                        )
                        raw_text = final_response.choices[0].message.content or ""
                        logger.info(f"[{step_name}] Received structured JSON ({len(raw_text)} chars)")
                    except Exception as e:
                        logger.error(f"[{step_name}] Final structured call failed: {e}")
                        raise RuntimeError(f"Failed to get structured response: {e}") from e
                
                if not raw_text or not raw_text.strip().startswith("{"):
                    raise RuntimeError(f"Expected JSON object, got: {raw_text[:200]}")

                try:
                    parsed = json.loads(raw_text)
                except JSONDecodeError as e:
                    raise RuntimeError(f"Invalid JSON: {e}. Response: {raw_text[:300]}") from e

                js_validate(instance=parsed, schema=schema)
                model_obj = model_cls.model_validate(parsed)
            else:
                model_obj = None
                parsed = None

            # Write debug bundle
            write_debug_bundle(
                claim_id=claim_id,
                step_name=step_name,
                system_prompt=system_prompt,
                user_content=user_content,
                user_payload=user_payload,
                raw_model_text=raw_text,
                parsed=parsed,
                validation_error=None,
                model_name=getattr(self.llm_client, "model", None),
                extra={
                    **(extra_debug or {}),
                    "tool_calls_made": tool_calls_made,
                    "iterations": iteration,
                },
            )

            return ToolEnabledStepResult(
                model=model_obj,
                raw_text=raw_text or "",
                parsed=parsed,
                tool_calls_made=tool_calls_made,
                iterations=iteration,
            )

        except Exception as e:
            validation_error = f"{type(e).__name__}: {e}"
            write_debug_bundle(
                claim_id=claim_id,
                step_name=step_name,
                system_prompt=system_prompt,
                user_content=user_content,
                user_payload=user_payload,
                raw_model_text=raw_text,
                parsed=parsed,
                validation_error=validation_error,
                model_name=getattr(self.llm_client, "model", None),
                extra={
                    **(extra_debug or {}),
                    "tool_calls_made": tool_calls_made,
                    "iterations": iteration,
                },
            )
            raise

"""AgentRunner for structured LLM orchestration with tool calling support."""

import json
import logging
import re
import time
from dataclasses import dataclass
from json import JSONDecodeError
from typing import Any, Callable, Dict, List, Optional, Type, Union

from jsonschema import validate as js_validate
from pydantic import BaseModel

from .llm_client import LLMClientQwen3Azure
from .debug_bundles import write_debug_bundle
from .json_utils import to_json

logger = logging.getLogger(__name__)


def _strip_model_artifacts(s: str) -> str:
    """Remove Qwen3-style <think> and <tool_call> blocks before JSON parsing.

    Handles both closed blocks (``<think>…</think>``) and truncated/unclosed
    blocks that result from the model exhausting its token budget mid-thought.
    """
    # Remove fully-closed think / tool_call blocks
    s = re.sub(r"<think>.*?</think>", "", s, flags=re.DOTALL)
    s = re.sub(r"<tool_call>.*?</tool_call>", "", s, flags=re.DOTALL)
    # Remove any remaining unclosed opening tag and everything that follows
    s = re.sub(r"<think>.*", "", s, flags=re.DOTALL)
    s = re.sub(r"<tool_call>.*", "", s, flags=re.DOTALL)
    return s.strip()


# Keep old name as alias for any external callers
_strip_thinking_tags = _strip_model_artifacts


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

    @staticmethod
    def _extract_json_object(text: str) -> str:
        """Extract the first balanced {...} block from text.

        Uses brace-depth counting so that when the model emits two JSON objects
        back-to-back (a common repair strategy) we take only the first complete
        object rather than slicing from the first '{' to the last '}' (which
        would span both objects and produce an 'Extra data' parse error).
        """
        objects = AgentRunner._extract_all_json_objects(text)
        return objects[0] if objects else text

    @staticmethod
    def _extract_all_json_objects(text: str) -> List[str]:
        """Extract every balanced {...} block from *text* in order of appearance.

        Handles model responses that contain multiple JSON objects (e.g. original
        followed by a self-correction).
        """
        results: List[str] = []
        pos = 0
        while pos < len(text):
            start = text.find("{", pos)
            if start == -1:
                break
            depth = 0
            in_string = False
            escape_next = False
            end = -1
            for i, ch in enumerate(text[start:], start):
                if escape_next:
                    escape_next = False
                    continue
                if ch == "\\" and in_string:
                    escape_next = True
                    continue
                if ch == '"':
                    in_string = not in_string
                    continue
                if in_string:
                    continue
                if ch == "{":
                    depth += 1
                elif ch == "}":
                    depth -= 1
                    if depth == 0:
                        end = i
                        break
            if end != -1:
                results.append(text[start : end + 1])
                pos = end + 1
            else:
                break
        return results

    @staticmethod
    def _build_retry_schema(schema: Dict[str, Any]) -> Dict[str, Any]:
        """Return a copy of *schema* with all 'description' fields stripped.

        Reduces token pressure on retry attempts while preserving structural
        and type constraints.
        """

        def _strip(obj: Any) -> Any:
            if isinstance(obj, dict):
                return {k: _strip(v) for k, v in obj.items() if k != "description"}
            if isinstance(obj, list):
                return [_strip(i) for i in obj]
            return obj

        return _strip(schema)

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

        user_content = (
            to_json(user_payload) if isinstance(user_payload, dict) else user_payload
        )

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

            raw_text = _strip_model_artifacts(raw_text)

            if not _looks_like_json_object(raw_text):
                snippet = raw_text.strip().replace("\n", " ")[:300]
                raise RuntimeError(f"Non-JSON model response: {snippet}")

            try:
                parsed = json.loads(raw_text)
            except JSONDecodeError as e:
                snippet = raw_text.strip().replace("\n", " ")[:300]
                raise RuntimeError(
                    f"Invalid JSON from model: {e}. Snippet: {snippet}"
                ) from e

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
        inject_fields: Optional[Dict[str, Any]] = None,
        post_validate: Optional[Callable[[Dict[str, Any]], None]] = None,
        max_tool_iterations: int = 5,
        final_structured_retries: int = 3,
        retry_backoff_s: float = 1.0,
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
            inject_fields: Dict of fields to merge into the parsed JSON before schema
                validation. Use to guarantee known-at-call-time values (e.g. referenceId)
                are present even when the model omits them.
            final_structured_retries: Retry attempts for the final structured output call
                on validation failure (same repair-message pattern as chat_completion).
            retry_backoff_s: Base backoff seconds between retries (exponential: s * 2^attempt).
            temperature: Sampling temperature
            max_tokens: Max completion tokens
            extra_debug: Additional debug metadata

        Returns:
            ToolEnabledStepResult with model, raw_text, parsed, tool_calls_made, iterations
        """
        user_content = (
            to_json(user_payload) if isinstance(user_payload, dict) else user_payload
        )

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ]

        tool_calls_made: List[Dict[str, Any]] = []
        iteration = 0
        raw_text: Optional[str] = None
        parsed: Optional[Dict[str, Any]] = None

        try:
            logger.info(
                f"[{step_name}] Starting tool-enabled step (max {max_tool_iterations} iterations)"
            )

            for iteration in range(1, max_tool_iterations + 1):
                logger.info(
                    f"[{step_name}] Iteration {iteration}: Calling LLM with {len(tools)} tools"
                )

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
                    logger.error(
                        f"[{step_name}] API call failed in iteration {iteration}: {e}"
                    )
                    raise

                message = response.choices[0].message
                raw_text = message.content or ""

                # Check for tool calls
                if not message.tool_calls:
                    logger.info(
                        f"[{step_name}] No tool calls - final response received"
                    )
                    break

                logger.info(
                    f"[{step_name}] LLM requested {len(message.tool_calls)} tool call(s)"
                )

                # Append assistant message with tool_calls
                messages.append(
                    {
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
                    }
                )

                # Execute each tool call
                for tool_call in message.tool_calls:
                    function_name = tool_call.function.name
                    try:
                        function_args = json.loads(tool_call.function.arguments)
                        logger.info(f"[{step_name}] Executing tool: {function_name}")
                    except json.JSONDecodeError as e:
                        logger.warning(
                            f"[{step_name}] Invalid JSON args for {function_name}: {e}"
                        )
                        function_args = {}
                        tool_result = {"error": f"Invalid JSON arguments: {e}"}
                    else:
                        try:
                            args_summary = json.dumps(function_args)[:200]
                            logger.info(
                                f"[{step_name}] Executing tool: {function_name}({args_summary})"
                            )
                            tool_result = tool_executor(function_name, function_args)
                            result_summary = (
                                str(tool_result)[:100] if tool_result else "None"
                            )
                            logger.info(
                                f"[{step_name}] Tool {function_name} returned: {result_summary}..."
                            )
                        except Exception as e:
                            logger.error(
                                f"[{step_name}] Tool {function_name} execution failed: {e}"
                            )
                            tool_result = {"error": f"Tool execution failed: {e}"}

                    # Log tool call
                    tool_calls_made.append(
                        {
                            "iteration": iteration,
                            "tool_name": function_name,
                            "arguments": function_args,
                            "result": tool_result,
                        }
                    )

                    # Append tool result to conversation
                    messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": tool_call.id,
                            "name": function_name,
                            "content": (
                                json.dumps(tool_result)
                                if not isinstance(tool_result, str)
                                else tool_result
                            ),
                        }
                    )

            logger.info(
                f"[{step_name}] Tool calling completed after {iteration} iteration(s)"
            )
            logger.info(f"[{step_name}] Total tool calls made: {len(tool_calls_made)}")

            # Get structured output if model_cls provided
            if model_cls is not None:
                schema = model_cls.model_json_schema()

                # If response isn't already valid JSON, trigger the final structured call
                # with retry logic mirroring chat_completion's repair-message pattern.
                if not raw_text or not raw_text.strip().startswith("{"):
                    logger.info(
                        f"[{step_name}] Requesting final structured output (up to {final_structured_retries + 1} attempts)"
                    )

                    # Full conversation already contains all tool results in `messages`.
                    # We append a hard JSON-only instruction once, then on each retry
                    # we further append a schema-error repair message.
                    _required_fields = schema.get("required", [])

                    # Extract tool results from the completed conversation so we can
                    # quote them explicitly in the final prompt.  The model has this
                    # information in context but consistently ignores it when writing
                    # the structured output — quoting it inline fixes that.
                    _tool_evidence_lines: List[str] = []
                    for _msg in messages:
                        if _msg.get("role") == "tool":
                            _tname = _msg.get("name", "tool")
                            _tcontent = _msg.get("content", "")
                            if isinstance(_tcontent, (dict, list)):
                                _tcontent = json.dumps(_tcontent)
                            # Truncate per result to keep the prompt reasonable
                            _tool_evidence_lines.append(
                                f"[{_tname}] {str(_tcontent)[:600]}"
                            )

                    _tool_evidence_block = ""
                    if _tool_evidence_lines:
                        _tool_evidence_block = (
                            "\n\nEVIDENCE FROM YOUR TOOL CALLS (you MUST use this to populate "
                            "policy_evidence, clinical_support_points, appeal_arguments, "
                            "appeal_strength, and documentation_needed in the JSON):\n"
                            + "\n---\n".join(_tool_evidence_lines)
                        )

                    base_final_messages = list(messages) + [
                        {
                            "role": "user",
                            "content": (
                                "You have finished gathering evidence. "
                                "Now output ONLY a single raw JSON object — no prose, no markdown, no code fences, no reasoning. "
                                "Do NOT start with 'Let me', 'Based on', 'I will', or any other text. "
                                f"Your ENTIRE response MUST start with {{ and end with }}. "
                                f"Every field listed in 'required' MUST be present: {_required_fields}. "
                                "The list fields (policy_evidence, clinical_support_points, appeal_arguments, "
                                "documentation_needed) MUST NOT be empty — populate them from the tool results below."
                                + _tool_evidence_block
                            ),
                        }
                    ]

                    last_final_err: Optional[Exception] = None
                    last_final_content: Optional[str] = None

                    for attempt in range(final_structured_retries + 1):
                        final_msgs = list(base_final_messages)

                        # On retry: append a hard JSON-only repair instruction
                        if attempt > 0 and last_final_err is not None:
                            logger.warning(
                                f"[{step_name}] Final structured call attempt {attempt + 1}: "
                                f"retrying after error: {str(last_final_err)[:200]}"
                            )
                            final_msgs.append(
                                {
                                    "role": "user",
                                    "content": (
                                        "CRITICAL INSTRUCTION: Respond with a single raw JSON object ONLY.\n"
                                        "Do NOT include any prose, explanation, reasoning, or markdown.\n"
                                        "Do NOT start with 'Let me', 'Based on', 'I will', or ANY other text.\n"
                                        f"Your ENTIRE response MUST start with {{ and end with }}.\n"
                                        f"Required fields that MUST be present: {_required_fields}\n"
                                        f"Previous error: {str(last_final_err)[:200]}"
                                    ),
                                }
                            )
                            time.sleep(retry_backoff_s * (2 ** (attempt - 1)))

                        try:
                            # On retries use stripped schema to reduce token pressure
                            _call_schema = (
                                self._build_retry_schema(schema)
                                if attempt > 0
                                else schema
                            )
                            final_response = (
                                self.llm_client.client.chat.completions.create(
                                    model=self.llm_client.model,
                                    messages=final_msgs,
                                    temperature=temperature,
                                    max_tokens=max_tokens,
                                    timeout=120,
                                    response_format={
                                        "type": "json_schema",
                                        "json_schema": {
                                            "name": "final_result",
                                            "strict": True,
                                            "schema": _call_schema,
                                        },
                                    },
                                )
                            )
                            last_final_content = (
                                final_response.choices[0].message.content or ""
                            )
                            last_final_content = _strip_model_artifacts(
                                last_final_content
                            )
                            logger.info(
                                f"[{step_name}] Final structured attempt {attempt + 1}: "
                                f"received {len(last_final_content)} chars (after think-strip)"
                            )

                            # Validate immediately — if it fails, loop for repair.
                            # Try each JSON object in the response in order (model may
                            # emit an original + a self-corrected version back-to-back).
                            _all_objects = AgentRunner._extract_all_json_objects(
                                last_final_content
                            )
                            if not _all_objects:
                                raise RuntimeError(
                                    f"Expected JSON object, got: {last_final_content[:200]}"
                                )

                            _obj_err: Optional[Exception] = None
                            _passed_raw: Optional[str] = None
                            for _obj_text in _all_objects:
                                try:
                                    _candidate = json.loads(_obj_text)
                                    _candidate_for_validation = (
                                        {**inject_fields, **_candidate}
                                        if inject_fields
                                        else _candidate
                                    )
                                    js_validate(
                                        instance=_candidate_for_validation,
                                        schema=schema,
                                    )
                                    if post_validate is not None:
                                        post_validate(_candidate_for_validation)
                                    _passed_raw = _obj_text
                                    _obj_err = None
                                    break
                                except (JSONDecodeError, RuntimeError, Exception) as _e:
                                    _obj_err = _e

                            if _obj_err is not None or _passed_raw is None:
                                # Always raise RuntimeError so the outer handler routes
                                # to the fast retry branch (not the sleep-delay API-error branch).
                                _msg = (
                                    str(_obj_err)
                                    if _obj_err
                                    else "No valid JSON object found"
                                )
                                raise RuntimeError(_msg) from _obj_err

                            # Passed — use this response
                            raw_text = _passed_raw
                            last_final_err = None
                            break

                        except (JSONDecodeError, RuntimeError) as e:
                            last_final_err = e
                            logger.warning(
                                f"[{step_name}] Final structured attempt {attempt + 1} failed: {e}"
                            )
                        except Exception as e:
                            last_final_err = e
                            # Truncate the error so the repair message doesn't overflow the model context
                            logger.warning(
                                f"[{step_name}] Final structured attempt {attempt + 1} API error: {str(e)[:300]}"
                            )
                            time.sleep(retry_backoff_s * (2**attempt))

                    if last_final_err is not None:
                        logger.error(
                            f"[{step_name}] All {final_structured_retries + 1} final structured attempts failed"
                        )
                        raise RuntimeError(
                            f"Failed to get structured response after {final_structured_retries + 1} attempts: "
                            f"{last_final_err}"
                        ) from last_final_err

                raw_text = _strip_model_artifacts(raw_text) if raw_text else raw_text
                if raw_text:
                    raw_text = AgentRunner._extract_json_object(raw_text)
                if not raw_text or not raw_text.strip().startswith("{"):
                    raise RuntimeError(
                        f"Expected JSON object, got: {raw_text[:200] if raw_text else 'None'}"
                    )

                try:
                    parsed = json.loads(raw_text)
                except JSONDecodeError as e:
                    raise RuntimeError(
                        f"Invalid JSON: {e}. Response: {raw_text[:300]}"
                    ) from e

                if inject_fields:
                    parsed = {**inject_fields, **parsed}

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

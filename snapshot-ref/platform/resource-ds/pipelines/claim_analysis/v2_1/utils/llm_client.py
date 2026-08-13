"""LLM client with retry logic, schema validation, and tool calling support (v1 parity)."""

import copy
import json
import logging
import os
import time
from typing import Any, Dict, List, Optional, Type, TypeVar

from jsonschema import validate as js_validate
from jsonschema.exceptions import ValidationError, SchemaError
from openai import OpenAI
from pydantic import BaseModel

logger = logging.getLogger(__name__)

T = TypeVar('T', bound=BaseModel)


class LLMClientQwen3Azure:
    """Production LLM client with retry, validation, and error recovery."""
    
    def __init__(self):
        """Initialize OpenAI client for Azure endpoint."""
        self.client = OpenAI(
            base_url=os.getenv("QWEN3_BASE_URL"),
            api_key=os.getenv("QWEN3_API_KEY")
        )
        self.model = "inclusionAI/Qwen3-32B-AWorld"

    @staticmethod
    def _strip_code_fences(text: str) -> str:
        """Remove markdown code fences from JSON responses."""
        t = (text or "").strip()
        if t.startswith("```"):
            lines = t.splitlines()
            if len(lines) >= 2 and lines[0].startswith("```") and lines[-1].startswith("```"):
                return "\n".join(lines[1:-1]).strip()
        return t

    @classmethod
    def _parse_and_validate(cls, content: str, schema: Dict[str, Any]) -> Dict[str, Any]:
        """Parse JSON and validate against schema."""
        cleaned = cls._strip_code_fences(content)
        try:
            data = json.loads(cleaned)
        except json.JSONDecodeError as e:
            raise ValidationError(f"Invalid JSON: {e.msg} (pos {e.pos})") from e

        js_validate(instance=data, schema=schema)
        return data

    def chat_completion(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.0,
        max_tokens: Optional[int] = None,
        response_schema: Optional[Dict[str, Any]] = None,
        retries: int = 3,
        retry_backoff_s: float = 1,
        timeout: Optional[float] = 300,
    ) -> str:
        """Chat completion with retry, validation, and error recovery.
        
        Args:
            messages: Conversation messages
            temperature: Sampling temperature
            max_tokens: Max completion tokens
            response_schema: JSON schema for validation
            retries: Retry attempts on validation failure
            retry_backoff_s: Backoff multiplier between retries
            timeout: Request timeout in seconds
            
        Returns:
            Canonical JSON string (if schema provided) or raw content
        """
        base_messages = list(messages)
        last_err: Optional[Exception] = None
        last_content: Optional[str] = None

        schema = copy.deepcopy(response_schema) if response_schema is not None else None
        if schema is not None:
            schema.setdefault("additionalProperties", False)

        for attempt in range(retries + 1):
            msgs = list(base_messages)

            # Add repair instruction on retry
            if attempt > 0 and schema is not None and last_err is not None:
                msgs.append({
                    "role": "user",
                    "content": (
                        "Your previous response did not match the required JSON Schema.\n"
                        f"Validation error: {last_err}\n"
                        "Return ONLY a JSON object that matches the schema exactly (no prose, no code fences)."
                    )
                })

            params = {
                "model": self.model,
                "messages": msgs,
                "temperature": temperature,
                "timeout": timeout,
            }
            if max_tokens:
                params["max_tokens"] = max_tokens

            if schema is not None:
                params["response_format"] = {
                    "type": "json_schema",
                    "json_schema": {
                        "name": "response",
                        "strict": True,
                        "schema": schema,
                    },
                }

            try:
                response = self.client.chat.completions.create(**params)
                last_content = response.choices[0].message.content
                
                # Debug logging to see what we actually got
                logger.debug(f"Attempt {attempt + 1}: Received content length: {len(last_content) if last_content else 0}")
                if last_content:
                    logger.debug(f"Attempt {attempt + 1}: Content preview: {repr(last_content[:200])}")
                
                # Handle empty or None responses
                if not last_content or not last_content.strip():
                    logger.warning(f"Attempt {attempt + 1}: LLM returned empty/whitespace-only response")
                    last_err = ValidationError("LLM returned empty response")
                    time.sleep(retry_backoff_s * (2 ** attempt))
                    continue

                if schema is None:
                    return last_content

                # Validate and return canonical JSON
                parsed = self._parse_and_validate(last_content, schema)
                return json.dumps(parsed, ensure_ascii=False)

            except (ValidationError, SchemaError) as e:
                last_err = e
                logger.warning(f"Attempt {attempt + 1}: Validation failed - {str(e)[:200]}")
                if last_content:
                    logger.debug(f"Attempt {attempt + 1}: Failed content was: {repr(last_content[:500])}")
                # Retry with repair instruction
            except Exception as e:
                last_err = e
                logger.warning(f"Attempt {attempt + 1}: Exception - {str(e)[:200]}")
                time.sleep(retry_backoff_s * (2 ** attempt))

        # Raise on final failure
        if last_err is None:
            raise RuntimeError("LLM call failed with unknown error")
        raise last_err
    
    def generate_structured_output(
        self,
        system_message: str,
        user_message: str,
        response_model: Type[T],
        temperature: float = 0.0,
    ) -> T:
        """Generate structured output (uses chat_completion internally).
        
        Args:
            system_message: System prompt
            user_message: User prompt
            response_model: Pydantic model for response
            temperature: Sampling temperature
            
        Returns:
            Instance of response_model
        """
        schema = response_model.model_json_schema()
        
        messages = [
            {"role": "system", "content": system_message},
            {"role": "user", "content": user_message},
        ]
        
        result = self.chat_completion(
            messages=messages,
            temperature=temperature,
            response_schema=schema,
        )
        
        parsed = json.loads(result)
        return response_model.model_validate(parsed)

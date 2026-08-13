import os
from dotenv import load_dotenv
import json
from openai import OpenAI
from pydantic import BaseModel, Field
load_dotenv(override=True)

class LLMClient:
    """
    Unified LLM client for Qwen with MCP tool integration.
    """

    def __init__(self, model="qwen3/qwen3-14b"):
        self.client = OpenAI(
            base_url="http://localhost:1234/v1",
            api_key="not-needed"
        )
        self.model = model

    def chat_completion(self, messages,
                        temperature=0,
                        max_tokens=None, 
                        response_format=None):
        """
        Create a chat completion.
        """
        params = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
        }
        if max_tokens:
            params["max_tokens"] = max_tokens

        if response_format:
            params["response_format"] ={
                "type": "json_schema",
                "json_schema": {
                    "schema": response_format
                }
            }
        
        try:
            response = self.client.chat.completions.create(**params)
            return response.choices[0].message.content
        except:
            return None
        
"""
class LLMClientGPT:
'''
    Unified LLM client for Qwen with MCP tool integration.
    

    def __init__(self):
        self.client = OpenAI(
            base_url=os.getenv("GPT_URL"),
            api_key=os.getenv("GPT_KEY")
        )
        self.model = "gpt-oss-120b"

    def chat_completion(self, messages,
                        temperature=0,
                        max_tokens=None, 
                        response_schema=None):
        
        Create a chat completion.
'''
        params = {
                "model": self.model,
                "messages": messages,
                "temperature": temperature,
            }
        if max_tokens:
            params["max_tokens"] = max_tokens

        #if response_schema:
        #    messages.append({"role": "user", 
        #                     "content": f"Response format: {response_schema}"})

        if response_schema is not None:
            # Optional but often desirable:
            response_schema.setdefault("additionalProperties", False)

            params["response_format"] = {
                "type": "json_schema",
                "json_schema": {
                    "name": "math_response",
                    "strict": True,
                    "schema": response_schema,
                },
            }

        try:
            response = self.client.chat.completions.create(**params)
            return response.choices[0].message.content
        except Exception as e:
            return str(e)
        

class LLMClientQwen3Azure:


    def __init__(self):
        self.client = OpenAI(
            base_url=os.getenv("QWEN3_BASE_URL"),
            api_key=os.getenv("QWEN3_API_KEY")
        )
        self.model = "inclusionAI/Qwen3-32B-AWorld"

    def chat_completion(self, messages, temperature=0, max_tokens=8000, response_schema=None):
        params = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "reasoning_effort":"low"
        }
        params["extra_body"] = {"enable_thinking": False}
        if max_tokens is not None:
            params["max_tokens"] = max_tokens

        if response_schema is not None:
            # Optional but often desirable:
            response_schema.setdefault("additionalProperties", False)

            params["response_format"] = {
                "type": "json_schema",
                "json_schema": {
                    "name": "math_response",
                    "strict": True,
                    "schema": response_schema,
                },
            }

        resp = self.client.chat.completions.create(**params)
        return resp.choices[0].message.content
"""     

import os
import copy
import json
import time
from typing import Any, Dict, Optional

from openai import OpenAI
from jsonschema import validate as js_validate
from jsonschema.exceptions import ValidationError, SchemaError


class LLMClientQwen3Azure:
    """
    Unified LLM client for Qwen with MCP tool integration.
    """

    def __init__(self):
        self.client = OpenAI(
            base_url=os.getenv("QWEN3_BASE_URL"),
            api_key=os.getenv("QWEN3_API_KEY")
        )
        self.model = "inclusionAI/Qwen3-32B-AWorld"


    @staticmethod
    def _strip_code_fences(text: str) -> str:
        t = (text or "").strip()
        if t.startswith("```"):
            # Handles ```json ... ``` or ``` ... ```
            lines = t.splitlines()
            if len(lines) >= 2 and lines[0].startswith("```") and lines[-1].startswith("```"):
                return "\n".join(lines[1:-1]).strip()
        return t

    @classmethod
    def _parse_and_validate(cls, content: str, schema: Dict[str, Any]) -> Dict[str, Any]:
        cleaned = cls._strip_code_fences(content)
        try:
            data = json.loads(cleaned)
        except json.JSONDecodeError as e:
            raise ValidationError(f"Invalid JSON: {e.msg} (pos {e.pos})") from e

        # jsonschema.validate will raise:
        # - ValidationError if instance doesn't match schema
        # - SchemaError if schema itself is invalid :contentReference[oaicite:1]{index=1}
        js_validate(instance=data, schema=schema)
        return data

    def chat_completion(
        self,
        messages,
        temperature=0,
        max_tokens=None,
        response_schema=None,
        retries: int = 3,
        retry_backoff_s: float = 1,
        timeout: Optional[float] = 60,
    ):
        """
        Create a chat completion.
        """
        base_messages = list(messages)  # avoid mutating caller list
        last_err: Optional[Exception] = None
        last_content: Optional[str] = None

        # Make a defensive copy so setdefault doesn't mutate the caller's schema dict.
        schema = copy.deepcopy(response_schema) if response_schema is not None else None
        if schema is not None:
            schema.setdefault("additionalProperties", False)

        for attempt in range(retries + 1):
            msgs = list(base_messages)

            # If prior attempt failed schema validation, add a tiny repair instruction.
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
                        "name": "math_response",
                        "strict": True,
                        "schema": schema,
                    },
                }

            try:
                response = self.client.chat.completions.create(**params)
                last_content = response.choices[0].message.content

                if schema is None:
                    return last_content

                # Validate + normalize to canonical JSON string (optional but handy)
                parsed = self._parse_and_validate(last_content, schema)
                return json.dumps(parsed, ensure_ascii=False)

            except (ValidationError, SchemaError) as e:
                last_err = e
                # Retry schema/JSON failures with the repair instruction above
            except Exception as e:
                last_err = e
                # Retry transient API errors with a tiny backoff
                time.sleep(retry_backoff_s * (2 ** attempt))

        # On failure, raise instead of returning an error string.
        # Returning error strings breaks downstream JSON parsing in AgentRunner.
        if last_err is None:
            raise RuntimeError("LLM call failed with unknown error")
        raise last_err


class LLMClientGPT:
    """
    Unified LLM client for Qwen with MCP tool integration.
    """

    def __init__(self):
        self.client = OpenAI(
            base_url=os.getenv("GPT_URL"),
            api_key=os.getenv("GPT_KEY")
        )
        self.model = "gpt-oss-120b"


    @staticmethod
    def _strip_code_fences(text: str) -> str:
        t = (text or "").strip()
        if t.startswith("```"):
            # Handles ```json ... ``` or ``` ... ```
            lines = t.splitlines()
            if len(lines) >= 2 and lines[0].startswith("```") and lines[-1].startswith("```"):
                return "\n".join(lines[1:-1]).strip()
        return t

    @classmethod
    def _parse_and_validate(cls, content: str, schema: Dict[str, Any]) -> Dict[str, Any]:
        cleaned = cls._strip_code_fences(content)
        try:
            data = json.loads(cleaned)
        except json.JSONDecodeError as e:
            raise ValidationError(f"Invalid JSON: {e.msg} (pos {e.pos})") from e

        # jsonschema.validate will raise:
        # - ValidationError if instance doesn't match schema
        # - SchemaError if schema itself is invalid :contentReference[oaicite:1]{index=1}
        js_validate(instance=data, schema=schema)
        return data

    def chat_completion(
        self,
        messages,
        temperature=0,
        max_tokens=None,
        response_schema=None,
        retries: int = 3,
        retry_backoff_s: float = 1,
        timeout: Optional[float] = 60,
    ):
        """
        Create a chat completion.
        """
        base_messages = list(messages)  # avoid mutating caller list
        last_err: Optional[Exception] = None
        last_content: Optional[str] = None

        # Make a defensive copy so setdefault doesn't mutate the caller's schema dict.
        schema = copy.deepcopy(response_schema) if response_schema is not None else None
        if schema is not None:
            schema.setdefault("additionalProperties", False)

        for attempt in range(retries + 1):
            msgs = list(base_messages)

            # If prior attempt failed schema validation, add a tiny repair instruction.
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
                        "name": "math_response",
                        "strict": True,
                        "schema": schema,
                    },
                }

            try:
                response = self.client.chat.completions.create(**params)
                last_content = response.choices[0].message.content

                if schema is None:
                    return last_content

                # Validate + normalize to canonical JSON string (optional but handy)
                parsed = self._parse_and_validate(last_content, schema)
                return json.dumps(parsed, ensure_ascii=False)

            except (ValidationError, SchemaError) as e:
                last_err = e
                # Retry schema/JSON failures with the repair instruction above
            except Exception as e:
                last_err = e
                # Retry transient API errors with a tiny backoff
                time.sleep(retry_backoff_s * (2 ** attempt))

        # On failure, raise instead of returning an error string.
        # Returning error strings breaks downstream JSON parsing in AgentRunner.
        if last_err is None:
            raise RuntimeError("LLM call failed with unknown error")
        raise last_err



if __name__ == "__main__":
    client = LLMClientGPT()
    class MathAnswer(BaseModel):
        question: str
        answer: int
        confidence: float

    schema = MathAnswer.model_json_schema()
    # print(client.client.models.list())
    response = client.chat_completion(response_schema=schema,
        messages=[{"role": "system",
                "content": (
                            f"You must respond ONLY with valid JSON matching the provided schema:"
                            "No explanations, no markdown, no extra text."
                        )
                },
                {
                    "role": "user",
                    "content": "What is 2 + 2?"
                }
            ]
        )
    # print(schema)
    print(response)

import os
import logging
from typing import Any, Dict, List, Optional
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()


class LLMClient:
    """
    Unified LLM client for Build Corpus.
    """

    def __init__(self):
        self.base_url = os.getenv("QWEN3_BASE_URL") or os.getenv("TT_API_BASE_URL")
        self.api_key = (
            os.getenv("QWEN3_API_KEY") or os.getenv("TT_API_KEY") or "not-needed"
        )
        self.model = os.getenv("QWEN3_MODEL") or "inclusionAI/Qwen3-32B-AWorld"

        if not self.base_url:
            logging.warning("LLM Base URL not found in environment variables.")

        self.client = OpenAI(base_url=self.base_url, api_key=self.api_key)

    def chat_completion(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.0,
        max_tokens: Optional[int] = None,
        response_schema: Optional[Dict[str, Any]] = None,
    ) -> Optional[str]:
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

        if response_schema:
            schema = response_schema.copy()
            schema.setdefault("additionalProperties", False)

            params["response_format"] = {
                "type": "json_schema",
                "json_schema": {
                    "name": "structured_output",
                    "strict": True,
                    "schema": schema,
                },
            }

        try:
            response = self.client.chat.completions.create(**params)
            return response.choices[0].message.content
        except Exception as e:
            logging.error(f"LLM chat_completion failed: {e}")
            return None


class LLMClientQwen3Azure(LLMClient):
    """
    Alias for compatibility with existing code patterns.
    """

    pass

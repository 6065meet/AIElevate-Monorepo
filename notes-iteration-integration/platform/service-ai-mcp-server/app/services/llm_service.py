"""LLM Service Client using the common library_ai_api_client."""

import logging
from typing import Any

from library_ai_api_client.api_client import APIClient

from app.core.config import settings

logger = logging.getLogger(__name__)


class AzureFoundryLLMClient:
    """Client for Azure Foundry LLM service using the common API client."""
    
    _instance = None
    
    def __new__(cls):
        """Singleton pattern implementation."""
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialize_client()
        return cls._instance
    
    def _initialize_client(self):
        """Initialize Azure Foundry LLM client using common API client."""
        self.base_url = settings.LLM_SERVICE_URL.rstrip('/')
        
        logger.info(
            f"Initializing Azure Foundry LLM client with URL: {self.base_url}"
        )
        logger.info(f"Using model: {settings.GPT_MODEL_NAME}")
        
        # We'll create the APIClient instance per request to avoid async context issues
    
    async def chat_completion(self, messages: list, **kwargs) -> dict[str, Any]:
        """Make a chat completion request to Azure Foundry API using common client."""
        try:
            # Extract the user message content
            user_messages = [msg for msg in messages if msg["role"] == "user"]
            if not user_messages:
                raise ValueError("No user messages found in conversation")
            
            # Use the last user message as input
            input_text = user_messages[-1]["content"]
            
            # Prepare request for Azure Foundry API
            payload = {
                "model": kwargs.get("model", settings.GPT_MODEL_NAME),
                "input": input_text,
                "temperature": kwargs.get("temperature", settings.GPT_TEMPERATURE),
                "max_output_tokens": kwargs.get("max_tokens", settings.GPT_MAX_TOKENS),
                "top_p": kwargs.get("top_p", 0.95),
                "stream": False
            }
            
            # Add stop sequences if provided
            if "stop" in kwargs:
                payload["stop"] = kwargs["stop"]
            
            # Log only non-sensitive metadata about the request
            logger.debug(
                "LLM Request - input length: %d characters",
                len(input_text) if isinstance(input_text, str) else 0,
            )
            
            # Use the common API client
            async with APIClient(base_url=self.base_url) as client:
                response = await client.post(
                    "/responses",
                    data=payload,
                    headers={
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },
                    timeout=settings.LLM_SERVICE_TIMEOUT
                )
                
                result = response.json()
            
            # Extract the response text from Azure Foundry format
            output_text = self._extract_response_text(result)
            
            if not output_text:
                logger.error("No response text found in Azure Foundry response")
                raise ValueError("No response text in API response")
            
            # Extract usage information
            usage = result.get("usage", {})
            
            log_msg = (
                f"Azure Foundry Response - Tokens: "
                f"Input: {usage.get('input_tokens', 'N/A')}, "
                f"Output: {usage.get('output_tokens', 'N/A')}"
            )
            logger.info(log_msg)
            
            return {
                "content": output_text,
                "usage": {
                    "prompt_tokens": usage.get("input_tokens", 0),
                    "completion_tokens": usage.get("output_tokens", 0),
                    "total_tokens": usage.get("total_tokens", 0)
                },
                "model": result.get("model", payload["model"]),
                "response_id": result.get("id", ""),
                "success": True
            }
            
        except Exception:
            logger.error("Error calling Azure Foundry API")
            return {
                "content": "LLM service unavailable",
                "usage": {},
                "model": kwargs.get("model", settings.GPT_MODEL_NAME),
                "success": False,
                "error": "LLM service error"
            }
    
    def _extract_response_text(self, response: dict[str, Any]) -> str:
        """Extract text from Azure Foundry response format."""
        try:
            # Azure Foundry returns response in "output" array
            output_array = response.get("output", [])
            
            # Look for message type in output
            for output_item in output_array:
                if (
                    output_item.get("type") == "message" and
                    output_item.get("role") == "assistant"
                ):
                    content_array = output_item.get("content", [])
                    for content_item in content_array:
                        if content_item.get("type") == "output_text":
                            return content_item.get("text", "").strip()
            
            # Fallback: try to extract from any text field
            if "text" in response:
                return response["text"].strip()
            
            # Last resort: return empty string
            return ""
            
        except Exception as e:
            logger.error(f"Error extracting text from Azure Foundry response: {e}")
            return ""
    
    async def close(self):
        """Close any open resources."""
        pass  # APIClient handles its own cleanup
    
    def get_client(self):
        """Get the base URL for debugging."""
        return self.base_url


# Global instance
llm_service_client = AzureFoundryLLMClient()
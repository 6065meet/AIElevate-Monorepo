"""Pydantic models for GPT request and response."""

from pydantic import BaseModel


class GPTRequest(BaseModel):
    """Model representing a request to the GPT service."""

    message: str
    json_response: bool | None = False
    system_prompt: str = "You are a helpful AI assistant."


class GPTResponse(BaseModel):
    """Model representing a response from the GPT service."""

    response: str

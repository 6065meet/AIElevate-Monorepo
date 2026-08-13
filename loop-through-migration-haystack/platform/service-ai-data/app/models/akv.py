# app/models/akv.py
"""Azure Key Vault models for key-value operations."""

from pydantic import BaseModel


class KeyValue(BaseModel):
    """Model for key-value pairs (used for both requests and responses)."""

    key: str
    value: str


class MessageResponse(BaseModel):
    """Simple message response for operations."""

    message: str

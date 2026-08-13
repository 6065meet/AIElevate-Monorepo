"""Pydantic model for a message."""

from pydantic import BaseModel


class Message(BaseModel):
    """Model representing a message."""

    message: str

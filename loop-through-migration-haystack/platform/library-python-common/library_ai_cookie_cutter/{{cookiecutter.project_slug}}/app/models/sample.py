"""Pydantic models for handling connection strings."""

from pydantic import BaseModel, Field


class ConnectionString(BaseModel):
    """Model representing a connection string configuration."""

    NEO4J_URI: str | None = Field(default=None)
    NEO4J_USER: str | None = Field(default=None)
    NEO4J_PASSWORD: str | None = Field(default=None)

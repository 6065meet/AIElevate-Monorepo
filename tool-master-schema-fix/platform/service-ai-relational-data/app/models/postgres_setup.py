"""Models for PostgreSQL product setup."""

from pydantic import BaseModel, Field

from app.core.config import settings


class PostgresConfigInput(BaseModel):
    """Connection settings accepted from product setup clients."""

    host: str = Field(..., min_length=1)
    port: int = Field(..., ge=1, le=65535)
    user: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)
    database: str = Field(default_factory=lambda: settings.POSTGRES_DATABASE)


class PostgresConfigRecord(BaseModel):
    """Payload persisted to AKV as individual PostgreSQL secrets."""

    config: PostgresConfigInput

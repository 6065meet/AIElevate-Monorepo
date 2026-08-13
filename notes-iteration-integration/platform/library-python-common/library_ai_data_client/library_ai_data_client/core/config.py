"""Application configuration settings using Pydantic."""

from pydantic import ConfigDict, field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    model_config = ConfigDict(extra="ignore", env_file=".env")

    DATA_SERVICE_URL: str = "http://localhost:54337"

    @field_validator("DATA_SERVICE_URL")
    @classmethod
    def validate_data_service_url(cls, v: str) -> str:
        """Ensure DATA_SERVICE_URL is not empty or None."""
        if not v or not v.strip():
            raise ValueError("DATA_SERVICE_URL cannot be empty or whitespace")
        return v


settings = Settings()

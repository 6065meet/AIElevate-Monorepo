"""Application configuration settings using Pydantic."""

from pydantic import ConfigDict, field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the claim client."""

    model_config = ConfigDict(extra="ignore", env_file=".env")

    CLAIM_SERVICE_URL: str = "http://localhost:8002"

    @field_validator("CLAIM_SERVICE_URL")
    @classmethod
    def validate_claim_service_url(cls, value: str) -> str:
        """Ensure CLAIM_SERVICE_URL is not empty."""
        if not value or not value.strip():
            raise ValueError("CLAIM_SERVICE_URL cannot be empty or whitespace")
        return value


settings = Settings()

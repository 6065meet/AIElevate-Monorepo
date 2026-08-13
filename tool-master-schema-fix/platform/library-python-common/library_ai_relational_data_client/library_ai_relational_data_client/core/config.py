"""Application configuration settings using Pydantic."""

from pydantic import ConfigDict, field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the relational data client."""

    model_config = ConfigDict(extra="ignore", env_file=".env")

    RELATIONAL_DATA_SERVICE_URL: str = "http://localhost:8002"

    @field_validator("RELATIONAL_DATA_SERVICE_URL")
    @classmethod
    def validate_relational_data_service_url(cls, value: str) -> str:
        """Ensure RELATIONAL_DATA_SERVICE_URL is not empty."""
        if not value or not value.strip():
            raise ValueError("RELATIONAL_DATA_SERVICE_URL cannot be empty")
        return value


settings = Settings()

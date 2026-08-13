"""Configuration settings for the service using Pydantic and environment variables."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    SERVICE_NAME: str = "service-ai-mcp-tools-manager"

    DATA_SERVICE_URL: str | None = "http://localhost:8001"
    CONNECTIONS_SERVICE_URL: str | None = "http://localhost:8003"

    class Config:
        """Pydantic configuration class to specify the environment file."""

        env_file = ".env"


settings = Settings()

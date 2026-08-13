"""Configuration settings for the service using Pydantic and environment variables."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    SERVICE_NAME: str = "service-ai-mcp-server"

    TOOLS_SERVICE_URL: str | None = "http://localhost:8000"
    CONNECTIONS_SERVICE_URL: str | None = "http://localhost:8000"
    DATA_SERVICE_URL: str | None = "http://localhost:8000"

    class Config:
        """Pydantic configuration class to specify the environment file."""

        env_file = ".env"


settings = Settings()

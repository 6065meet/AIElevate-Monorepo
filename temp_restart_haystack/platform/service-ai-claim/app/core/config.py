"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-claim"

    DATA_SERVICE_URL: str | None = "http://localhost:8001"
    CONNECTIONS_SERVICE_URL: str | None = "http://localhost:8003"

    model_config = {"env_file": ".env"}


settings = Settings()

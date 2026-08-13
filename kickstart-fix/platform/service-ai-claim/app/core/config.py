"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    DATA_SERVICE_URL: str | None = "http://localhost:9000"
    CONNECTIONS_SERVICE_URL: str | None = "http://localhost:7000"

    model_config = {"env_file": ".env"}


settings = Settings()

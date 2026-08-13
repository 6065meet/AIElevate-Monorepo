"""Application configuration settings using Pydantic."""

from pydantic import ConfigDict
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    model_config = ConfigDict(extra="ignore", env_file=".env")

    CONNECTIONS_SERVICE_URL: str | None = "http://localhost:60459"


settings = Settings()

"""Application configuration settings using Pydantic."""

from pydantic import ConfigDict
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    model_config = ConfigDict(extra="ignore", env_file=".env")

    DIFY_URL: str | None = "http://localhost:8000"
    DIFY_USERNAME: str | None = "admin"
    DIFY_PASSWORD: str | None = "password"


settings = Settings()

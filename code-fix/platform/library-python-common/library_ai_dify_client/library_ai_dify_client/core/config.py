"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    DIFY_SERVICE_URL: str | None = "http://localhost:8000"
    DIFY_USERNAME: str | None = "admin"
    DIFY_PASSWORD: str | None = "password"

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"


settings = Settings()

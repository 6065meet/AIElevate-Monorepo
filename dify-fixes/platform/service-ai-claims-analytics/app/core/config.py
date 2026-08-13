"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-claims-analytics"

    DATA_SERVICE_URL: str | None = "http://localhost:8200"
    INDEX_NAME: str = "claim_results"

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"


settings = Settings()

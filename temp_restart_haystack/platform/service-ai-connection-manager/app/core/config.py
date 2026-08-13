"""Configuration settings for the AI connection manager service."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application configuration settings."""

    SERVICE_NAME: str = "service-ai-connection-manager"

    DATA_SERVICE_URL: str = "http://localhost:8001"  # Placeholder for future
    CONNECTION_SECRET_KEY: str = "your-secret-key"

    class Config:
        """Configuration for settings management."""

        env_file = ".env"
        extra = "ignore"


settings = Settings()

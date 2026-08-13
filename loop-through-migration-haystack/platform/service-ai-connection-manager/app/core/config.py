"""Configuration settings for the AI connection manager service."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application configuration settings."""

    SERVICE_NAME: str = "service-ai-connection-manager"

    DATA_SERVICE_URL: str = "http://service-ai-data:8000"  # Placeholder for future
    CONNECTION_SECRET_KEY: str = "your-secret-key"

    class Config:
        """Configuration for settings management."""

        env_file = ".env"


settings = Settings()

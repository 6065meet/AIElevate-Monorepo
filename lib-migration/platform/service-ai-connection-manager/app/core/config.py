"""Configuration settings for the AI connection manager service."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application configuration settings."""

    DATA_SERVICE_URL: str = "http://localhost:55755"  # Placeholder for future
    CONNECTION_SECRET_KEY: str = "qp0nr7SczZY5_fhSahEhBm7PQGROrTwzgTBv7R9RMyo="

    class Config:
        """Configuration for settings management."""

        env_file = ".env"


settings = Settings()

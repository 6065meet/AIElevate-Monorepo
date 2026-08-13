"""Configuration settings for the service using Pydantic and environment variables."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    TOOLS_SERVICE_URL: str | None = "http://localhost:52497"
    CONNECTIONS_SERVICE_URL: str | None = "http://localhost:51971"
    DATA_SERVICE_URL: str | None = "http://localhost:52219"

    class Config:
        """Pydantic configuration class to specify the environment file."""

        env_file = ".env"


settings = Settings()

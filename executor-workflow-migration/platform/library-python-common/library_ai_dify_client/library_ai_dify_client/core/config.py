"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    DIFY_URL: str | None = "http://localhost:65491"
    DIFY_USERNAME: str | None = "sa@ailevate.com"
    DIFY_PASSWORD: str | None = "18POTdNCfofhSextZsZb"

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"


settings = Settings()

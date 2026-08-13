"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    ELASTICSEARCH_HOST: str
    ELASTICSEARCH_USER: str
    ELASTICSEARCH_PASSWORD: str
    ELASTICSEARCH_FINGERPRINT: str
    ELASTICSEARCH_AGENTS_INDEX: str

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"


settings = Settings()

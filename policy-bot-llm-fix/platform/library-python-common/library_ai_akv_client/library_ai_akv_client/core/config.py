"""Configuration settings for the service-ai-data application."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the service-ai-data application."""

    AKV_VAULT_NAME: str | None = "vault-name"

    class Config:
        """Configuration for Pydantic settings."""

        env_file = ".env"


settings = Settings()

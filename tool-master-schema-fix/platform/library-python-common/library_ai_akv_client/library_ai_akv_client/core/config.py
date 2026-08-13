"""Configuration settings for the Azure Key Vault client library."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration settings for the Azure Key Vault client library."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore", 
    )

    AKV_VAULT_NAME: str | None = "vault-name"


settings = Settings()

"""Application configuration using Pydantic settings."""

from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Service Configuration
    SERVICE_NAME: str = "service-ai-relational-data"
    ENVIRONMENT: str = "development"

    # Observability
    OTEL_SERVICE_NAME: str = "service-ai-relational-data"
    PROMETHEUS_ENABLED: bool = True

    # Feature flag service URL
    FEATURE_FLAG_SERVICE_URL: str | None = None
    AILEVATE_CUSTOMER_ENVIRONMENT: str = "local"

    # Redis Configuration
    REDIS_URL: str = "redis://localhost:6379/0"
    REDIS_PASSWORD: str | None = None
    REDIS_KEY_PREFIX: str = "service-ai-relational-data"

    # Database Name
    POSTGRES_DATABASE: str = "postgres"

    AKV_MODE: Literal["remote", "local", "stub"] = "remote"
    AKV_VAULT_NAME: str = ""
    LOCAL_AKV_BASE_URL: str = "http://localhost:3700"
    AKV_STUB_INITIAL_VALUES: dict[str, str] = {
        "postgres-host": "",
        "postgres-port": "",
        "postgres-user": "",
        "postgres-password": "",
        "postgres-database": "",
    }


settings = Settings()

"""Configuration settings for the AI connection manager service."""


from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration settings."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    SERVICE_NAME: str = "service-ai-connection-manager"

    DATA_SERVICE_URL: str = "http://localhost:8001"  # Placeholder for future
    RELATIONAL_DATA_SERVICE_URL: str = "http://localhost:8002"
    CONNECTION_SECRET_KEY: str = "your-secret-key"

    # Feature flag service
    FEATURE_FLAG_SERVICE_URL: str | None = None
    AILEVATE_CUSTOMER_ENVIRONMENT: str = "dev-env"


settings = Settings()

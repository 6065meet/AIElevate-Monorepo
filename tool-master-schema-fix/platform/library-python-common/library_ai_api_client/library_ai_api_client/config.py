"""Configuration settings for the API client."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class APIClientSettings(BaseSettings):
    """Configuration settings for the API client."""

    # Retry configuration
    API_CLIENT_RETRY_ENABLED: bool = True
    API_CLIENT_MAX_RETRIES: int = 3
    API_CLIENT_RETRY_WAIT_TIME: float = 10.0  # seconds
    API_CLIENT_RETRY_BACKOFF_BASE: float = 1.0
    API_CLIENT_RETRY_BACKOFF_MAX: float = 60.0
    API_CLIENT_RETRY_JITTER: float = 0.25

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",  # Ignore extra environment variables from other services
    )


settings = APIClientSettings()

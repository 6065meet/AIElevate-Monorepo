"""Configuration settings for the API client."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class APIClientSettings(BaseSettings):
    """Configuration settings for the API client."""

    # Retry configuration
    API_CLIENT_RETRY_ENABLED: bool = True
    API_CLIENT_MAX_RETRIES: int = 3
    API_CLIENT_RETRY_WAIT_TIME: float = 10.0  # seconds

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",  # Ignore extra environment variables from other services
    )


settings = APIClientSettings()

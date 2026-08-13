"""Configuration settings for service-ai-feature-flag."""

import json
from typing import Any

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration settings."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    SERVICE_NAME: str = "service-ai-feature-flag"

    LAUNCHDARKLY_SDK_KEY: str | None = None
    AILEVATE_CUSTOMER_ENVIRONMENT: str = "local"

    RETRY_ATTEMPTS: int = 3
    RETRY_BASE_DELAY_MS: int = 100
    RETRY_MAX_DELAY_MS: int = 500

    DEFAULT_FLAG_FALLBACKS: dict[str, Any] = Field(default_factory=dict)

    @field_validator("DEFAULT_FLAG_FALLBACKS", mode="before")
    @classmethod
    def parse_default_flag_fallbacks(cls, value: Any) -> dict[str, Any]:
        """Parse JSON environment string into a fallback dictionary."""
        if value is None or value == "":
            return {}
        if isinstance(value, dict):
            return value
        if isinstance(value, str):
            parsed = json.loads(value)
            if isinstance(parsed, dict):
                return parsed
        raise ValueError("DEFAULT_FLAG_FALLBACKS must be a JSON object")


settings = Settings()

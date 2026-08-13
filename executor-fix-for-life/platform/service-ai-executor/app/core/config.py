"""Configuration settings for the application."""

from pydantic import ConfigDict
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-executor"

    model_config = ConfigDict(extra="ignore", env_file=".env")

    DATA_SERVICE_URL: str = "http://localhost:8000"
    CONNECTIONS_SERVICE_URL: str = "http://localhost:8000"
    WORKFLOW_SERVICE_URL: str = "http://localhost:8000"
    ELASTIC_INDEX: str = "workflow_executions"
    LAUNCHDARKLY_SDK_KEY: str = "launchdarkly-sdk-key"
    AILEVATE_CUSTOMER_ENVIRONMENT: str = "dev-env"


settings = Settings()

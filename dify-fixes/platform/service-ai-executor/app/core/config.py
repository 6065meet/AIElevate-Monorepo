"""Configuration settings for the application."""

from pydantic import ConfigDict
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-executor"

    model_config = ConfigDict(extra="ignore", env_file=".env")

    DATA_SERVICE_URL: str = ""
    DIFY_URL: str = ""
    DIFY_MANAGER_SERVICE_URL: str = ""
    CONNECTIONS_SERVICE_URL: str = ""
    WORKFLOW_SERVICE_URL: str = "https://service-ai-workflow-service:8000"
    ELASTIC_INDEX: str = ""
    DIFY_USERNAME: str = ""
    DIFY_PASSWORD: str = ""


settings = Settings()

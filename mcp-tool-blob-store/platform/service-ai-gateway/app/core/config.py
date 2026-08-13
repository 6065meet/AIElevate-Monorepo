"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-gateway"

    CLAIMS_ANALYTICS_SERVICE_URL: str = ""
    DATA_SERVICE_URL: str = ""
    LLM_SERVICE_URL: str = ""
    CONNECTION_MANAGER_SERVICE_URL: str = ""
    CLAIM_SERVICE_URL: str = ""
    DIFY_MANAGER_SERVICE_URL: str = ""
    WORKFLOW_SERVICE_URL: str = ""

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"
        extra = "allow"  # Allow extra environment variables


settings = Settings()

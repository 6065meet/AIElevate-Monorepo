"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-gateway"

    DATA_SERVICE_URL: str = "http://localhost:8001"
    LLM_SERVICE_URL: str = "http://localhost:8006"
    CONNECTION_MANAGER_SERVICE_URL: str = "http://localhost:8003"
    CLAIM_SERVICE_URL: str = "http://localhost:8002"
    DIFY_MANAGER_SERVICE_URL: str = "http://localhost:8004"
    WORKFLOW_SERVICE_URL: str = "http://localhost:8009"
    RELATIONAL_DATA_SERVICE_URL: str = "http://localhost:8010"

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"
        extra = "allow"  # Allow extra environment variables


settings = Settings()

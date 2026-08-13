"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    CLAIMS_ANALYTICS_SERVICE_URL: str = "http://localhost:58381"
    DATA_SERVICE_URL: str = "http://localhost:58453"
    LLM_SERVICE_URL: str = "http://localhost:58635/"
    CONNECTION_MANAGER_SERVICE_URL: str = "http://localhost:58753/"
    CLAIM_SERVICE_URL: str = "http://localhost:58815/"
    DIFY_MANAGER_SERVICE_URL: str = "http://localhost:58885/"

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"
        extra = "allow"  # Allow extra environment variables


settings = Settings()

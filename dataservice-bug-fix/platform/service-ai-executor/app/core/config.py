"""Configuration settings for the application."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    DATA_URL: str = ""
    DIFY_URL: str = ""
    DIFY_MANAGER_SERVICE_URL: str = ""
    CONNECTIONS_URL: str = ""
    ELASTIC_INDEX: str = ""
    DIFY_USERNAME: str = ""
    DIFY_PASSWORD: str = ""

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"


settings = Settings()

"""Configuration settings for the application."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    DATA_URL: str = ""
    DIFY_URL: str = ""
    WORKFLOW_URL: str = ""
    ELASTIC_INDEX: str = ""
    USERNAME: str = ""
    PASSWORD: str = ""

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"


settings = Settings()

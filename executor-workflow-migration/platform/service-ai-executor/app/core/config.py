"""Configuration settings for the application."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    DATA_URL: str = "http://localhost:65298"
    DIFY_URL: str = "http://localhost:65491"
    WORKFLOW_URL: str = "http://localhost:49226/"
    CONNECTIONS_URL: str = "http://localhost:49317/"
    ELASTIC_INDEX: str = "workflow_executions"
    DIFY_USERNAME: str = "sa@ailevate.com"
    DIFY_PASSWORD: str = "18POTdNCfofhSextZsZb"

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"


settings = Settings()

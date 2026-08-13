"""Configuration settings for the application."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    DATA_URL: str = "http://localhost:52587"
    DIFY_URL: str = "http://localhost:56105"
    WORKFLOW_URL: str = "http://localhost:52801"
    CONNECTIONS_URL: str = "http://localhost:52883"
    ELASTIC_INDEX: str = "workflow_executions"
    USERNAME: str = "sa@ailevate.com"
    PASSWORD: str = "18POTdNCfofhSextZsZb"

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"


settings = Settings()

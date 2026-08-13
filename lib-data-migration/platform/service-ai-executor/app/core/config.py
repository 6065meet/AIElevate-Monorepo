"""Configuration settings for the application."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    DATA_URL: str = "http://localhost:64666"
    DIFY_URL: str = "http://localhost:64763"
    WORKFLOW_URL: str = "http://localhost:64895"
    ELASTIC_INDEX: str = "workflow_executions"
    USERNAME: str = "sa@ailevate.com"
    PASSWORD: str = "18POTdNCfofhSextZsZb"

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"


settings = Settings()

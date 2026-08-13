"""Configuration settings for the service-ai-data application."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the service-ai-data application."""

    ELASTICSEARCH_HOST: str = "https://localhost:9200"
    ELASTICSEARCH_USER: str = "elastic"
    ELASTICSEARCH_PASSWORD: str = "your-password"
    ELASTICSEARCH_CA_PATH: str = "/tmp"

    USE_DEPLOYED_ELASTICSEARCH: bool = True

    AKV_VAULT_NAME: str = "vault-name"
    AKV_SECRET_NAME: str = "secret-name"

    LAUNCHDARKLY_SDK_KEY: str = "your-launchdarkly-sdk-key"

    ENVIRONMENT: str = "dev-env"

    class Config:
        """Configuration for Pydantic settings."""

        env_file = ".env"


settings = Settings()
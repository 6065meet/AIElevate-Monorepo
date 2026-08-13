"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-dify-manager"

    DATA_SERVICE_URL: str | None = "http://localhost:9000"
    DIFY_URL: str | None = "http://localhost:8000"
    CONNECTIONS_SERVICE_URL: str | None = "http://localhost:7000"
    DIFY_USERNAME: str | None = "admin"
    DIFY_PASSWORD: str | None = "password"
    DIFY_PG_HOST: str | None = "localhost"
    DIFY_PG_PORT: int | None = 5432
    DIFY_PG_USERNAME: str | None = "postgres"
    DIFY_PG_PASSWORD: str | None = "postgres"
    DIFY_PG_DATABASE: str | None = "postgres"
    AUTHORIZED_WORKFLOWS: list[str] = [
        "main-kpi-workflow-revenue-recollection-rate",
        "main-kpi-workflow-write-off-ratio",
        "main-kpi-workflow-accounts-receivable",
        "main-kpi-workflow-potential-revenue",
    ]
    DIFY_LLM_DISPLAY_NAME: str | None = "Qwen3-32B"
    DIFY_LLM_API_KEY: str | None = "your_api_key"
    DIFY_LLM_ENDPOINT_URL: str | None = "http://localhost:8000/v1/models"
    DIFY_LLM_CONTEXT_SIZE: int | None = 128000
    DIFY_LLM_MAX_TOKENS: int | None = 128000
    DIFY_LLM_ENDPOINT_MODEL_NAME: str | None = "Qwen/Qwen3-32B"
    WORKFLOW_STALE_MINUTES: int | None = 40

    #####
    # LaunchDarkly configuration
    #####

    LAUNCHDARKLY_SDK_KEY: str = "your-launchdarkly-sdk-key"
    AILEVATE_CUSTOMER_ENVIRONMENT: str = "dev-env"

    class Config:
        """Configuration for environment variable loading."""

        env_file = ".env"


settings = Settings()

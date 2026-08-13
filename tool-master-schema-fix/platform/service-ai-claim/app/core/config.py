"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-claim"
    # Read/write aliases, not physical indices: service-ai-data provisions each
    # mapping file as `main_<name>` and points the bare name at it as an alias.
    CLAIMS_INDEX: str = "claims"
    CLAIM_SERVICES_INDEX: str = "claim_services"
    CLAIM_ENCOUNTERS_INDEX: str = "claim_encounters"

    DATA_SERVICE_URL: str | None = "http://localhost:8001"
    CONNECTIONS_SERVICE_URL: str | None = "http://localhost:8003"
    EXECUTOR_SERVICE_URL: str | None = "http://localhost:8005"
    RELATIONAL_DATA_SERVICE_URL: str = "http://localhost:8002"

    FEATURE_FLAG_SERVICE_URL: str | None = "http://localhost:8000"
    AILEVATE_CUSTOMER_ENVIRONMENT: str = "dev-env"

    model_config = {"env_file": ".env"}


settings = Settings()

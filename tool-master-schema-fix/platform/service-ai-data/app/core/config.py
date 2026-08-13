"""Configuration settings for the service-ai-data application."""

from typing import Literal

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the service-ai-data application."""

    # Application name, used for logging and tracing
    SERVICE_NAME: str = "service-ai-data"

    CONNECTIONS_SERVICE_URL: str | None = "http://service-ai-connection-manager:8000"

    #####
    # Dependency mode selection
    #####

    AKV_MODE: Literal["remote", "local", "stub"] = "remote"
    CONNECTIONS_MODE: Literal["remote", "stub"] = "remote"
    LOCAL_AKV_BASE_URL: str = "http://localhost:3700"
    AKV_STUB_INITIAL_VALUES: dict[str, str] = {}
    CONNECTIONS_STUB_CONNECTIONS: list[dict] = []

    # Configuration for background task runner
    #
    # Default behavior (when no .env / env override is provided):
    # - Runner is disabled because no built-in periodic tasks remain.
    #
    # Runtime env overrides:
    # - TASK_RUNNER_ENABLED=true enables periodic background tasks.
    # - TASK_RUNNER_TASKS accepts a comma-separated list of task names.
    # - TASK_RUNNER_INTERVAL_S controls the pause between two runs.
    TASK_RUNNER_ENABLED: bool = False
    TASK_RUNNER_TASKS: str = ""
    TASK_RUNNER_INTERVAL_S: int = 18000
    TASK_RUNNER_LOCK_TTL_S: int = 900
    TASK_RUNNER_LOCK_HEARTBEAT_INTERVAL_S: int = 30

    # Redis configuration for distributed locking and caching
    REDIS_URL: str = "redis://redis:6379"
    REDIS_PASSWORD: str | None = None
    REDIS_KEY_PREFIX: str = "service-ai-data"
    REDIS_ALLOW_SHARED_KEYS: bool = False

    #####
    # Azure Key Vault configuration
    #####

    # Azure Key Vault name (where is saved ES).
    # Automatically set on Production, can be overridden in .env for local dev/testing.
    #
    # Note about Azure KeyVault authentication:
    # DefaultAzureCredential will automatically use your (local) Azure CLI credentials
    # or Managed Identity (in production) to authenticate with AKV.
    # If you are running locally, you need to have valid Azure credentials (az login).
    #
    # Then, all you need is the Vault name which is set in the AKV_VAULT_NAME
    # variable.
    #
    # To retrieve the vault name of a cluster (injected automatically in the pod):
    # kubectl exec -n ai svc/service-ai-data -- printenv AKV_VAULT_NAME
    AKV_VAULT_NAME: str = "vault-name"

    #####
    # Feature flag service
    #####

    FEATURE_FLAG_SERVICE_URL: str | None = "http://localhost:8000"
    AILEVATE_CUSTOMER_ENVIRONMENT: str = "dev-env"
    AILEVATE_CUSTOMER_BUILD_ID: str = ""

    #####
    # Bootstrap settings
    #####

    # Seed data that will be inserted instead of upserted
    BOOTSTRAP_INSERT_ONLY_INDICES: list[str] = [
        "authentication_configurations",
        "onboarding_steps",
    ]

    # Define a custom bootstrap seed dir (for local development/testing).
    BOOTSTRAP_SEED_DIR: str = ""

    # Distributed bootstrap lock settings (Redis)
    BOOTSTRAP_LOCK_TTL_S: int = 180
    BOOTSTRAP_LOCK_HEARTBEAT_INTERVAL_S: int = 15
    BOOTSTRAP_LOCK_WAIT_S: int = 5

    # AKV Redis cache settings
    AKV_REDIS_CACHE_TTL_S: int = 300
    AKV_REDIS_NOT_FOUND_TTL_S: int = 30

    class Config:
        """Configuration for Pydantic settings."""

        env_file = ".env"


settings = Settings()

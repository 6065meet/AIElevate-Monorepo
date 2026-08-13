"""Configuration settings for the service-ai-data application."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the service-ai-data application."""

    # Application name, used for logging and tracing
    SERVICE_NAME: str = "service-ai-data"

    CONNECTIONS_SERVICE_URL: str | None = "http://localhost:8003"

    # Configuration for background task runner
    #
    # Default behavior (when no .env / env override is provided):
    # - Runner is enabled.
    # - Only `cleanup_orphan_connections` is selected.
    # - First run happens immediately when the app startup flow reaches
    #   "bootstrap ready".
    # - Then it runs every TASK_RUNNER_INTERVAL_S seconds.
    #
    # Runtime env overrides:
    # - TASK_RUNNER_ENABLED=false disables all periodic background tasks.
    # - TASK_RUNNER_TASKS accepts a comma-separated list of task names.
    # - TASK_RUNNER_INTERVAL_S controls the pause between two runs.
    TASK_RUNNER_ENABLED: bool = True
    TASK_RUNNER_TASKS: str = "cleanup_orphan_connections"
    TASK_RUNNER_INTERVAL_S: int = 18000
    TASK_RUNNER_LOCK_TTL_S: int = 900
    TASK_RUNNER_LOCK_HEARTBEAT_INTERVAL_S: int = 30

    # Redis configuration for distributed locking and caching
    REDIS_URL: str = "redis://localhost:6379"
    REDIS_PASSWORD: str | None = None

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

    # For local development/testing, it is possible to override AKV values by
    # setting AKV_* environment variables.

    # Note that if AKV_ES_URL is set, the service will skip cert verification
    AKV_ES_URL: str = ""
    AKV_ES_USER: str = ""
    AKV_ES_PASSWORD: str = ""
    AKV_ES_ADMIN_EMAIL: str = ""

    #####
    # LaunchDarkly configuration
    #####

    LAUNCHDARKLY_SDK_KEY: str = "your-launchdarkly-sdk-key"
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

    def get_akv_override(self, name: str, secret_value: str | None) -> str:
        """Get value from environment variable override or AKV secret."""
        env_var_name = "AKV_" + name.upper().replace("-", "_")
        return getattr(self, env_var_name, None) or secret_value or ""

    class Config:
        """Configuration for Pydantic settings."""

        env_file = ".env"


settings = Settings()

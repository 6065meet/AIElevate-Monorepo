"""Configuration settings for the service-ai-data application."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the service-ai-data application."""

    # Path to bootstrap seed files
    # (can be defined in .env for a custom bootstrap data directory - Used for testing)
    BOOTSTRAP_SEED_DIR: str = ""

    # Key Vault configuration
    AKV_VAULT_NAME: str = "vault-name"

    # LaunchDarkly configuration
    LAUNCHDARKLY_SDK_KEY: str = "your-launchdarkly-sdk-key"
    AILEVATE_CUSTOMER_ENVIRONMENT: str = "dev-env"

    # Seed data that will be inserted intead of upserted
    INSERT_ONLY_INDICES: list[str] = [
        "authentication_configurations",
        "onboarding_steps",
    ]

    # Overrides for local development, replacing the KV-stored config
    USE_LOCAL_CONFIG: bool = False
    LOCAL_ADMIN_EMAIL: str = "default@example.com"
    LOCAL_ES_CA_CERTS: str = ""

    class Config:
        """Configuration for Pydantic settings."""

        env_file = ".env"


settings = Settings()

"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-workflow"
    # Path where CSV files are stored for chargemaster pipelines
    CSV_FILES_VOLUME_PATH: str = "/usr/src/service-ai-workflow/files"

    DATA_SERVICE_URL: str | None = "http://localhost:62651"
    MCP_SERVER_URL: str | None = "http://localhost:56832"
    LLM_SERVICE_URL: str | None = "http://localhost:57167"
    CLAIM_SERVICE_URL: str | None = "http://localhost:57492/"
    CHAT_OPENAI_API_KEY: str | None = "DyNzcOKie4tRJ06TuuHnFlgPWBqL0Zj8RVJony4z64QiYqAbeVQLJQQJ99BLAAAAAAAAAAAAINFRAZML3N6h"
    GPT_MODEL_NAME: str | None = "inclusionAI/Qwen3-32B-AWorld"
    STANDARD_CHARGE_INDEX: str = "contract_standard_charges"
    STANDARD_CHARGE_BATCH_SIZE: int = 5
    CONTRACTS_INDEX: str = "truepay_contracts"
    AILEVATE_CUSTOMER_ENVIRONMENT: str = "dev-env"
    LAUNCHDARKLY_SDK_KEY: str = "hdhDA7lDgPcD4TpTkQEKWihN63gXnln5mHHp5Sg3-hs"

    # LLM retry configuration
    # Timeout for LLM requests in seconds (base timeout, doubles on retries)
    LLM_TIMEOUT: int = 300
    # Max retry attempts (does not include initial request)
    LLM_MAX_RETRIES: int = 2
    # Wait time between retries increases exponentially (doubles each time)
    LLM_RETRY_WAIT_START: int = 10
    LLM_RETRY_WAIT_MULTIPLIER: int = 2
    # Maximum wait time between retries (in seconds)
    LLM_RETRY_MAX_WAIT: int = 60

    # Interrupt controller configuration
    # Ownership lease TTL in seconds (how long before lease expires)
    INTERRUPT_LEASE_TTL: int = 60
    # Heartbeat renewal interval in seconds (should be << LEASE_TTL)
    INTERRUPT_HEARTBEAT_INTERVAL: int = 15
    # TTL for interrupt signal keys in seconds (prevents orphaned signals)
    INTERRUPT_SIGNAL_TTL: int = 300
    EXECUTION_RUNNING_TTL_SECONDS: int = 21600
    EXECUTION_STEP_BATCH_SIZE: int = 25
    EXECUTION_STEP_FLUSH_INTERVAL_SECONDS: int = 30
    EXECUTION_STEP_BUFFER_TTL_SECONDS: int = 21600

    # Redis configuration for interrupt controller
    REDIS_URL: str = "redis://localhost:61190"
    REDIS_DB: int = 0
    REDIS_USER: str | None = None
    REDIS_PASSWORD: str | None = "verySecure123!"
    # Backward-compatible alias; prefer REDIS_PASSWORD.
    REDIS_PASS: str | None = "verySecure123!"

    # Enable debug mode (Haystack logging, etc.)
    DEBUG: bool = False

    model_config = {"env_file": ".env"}


settings = Settings()

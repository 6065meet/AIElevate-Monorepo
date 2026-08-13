"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-workflow"
    # Path where CSV files are stored for chargemaster pipelines
    CSV_FILES_VOLUME_PATH: str = "/usr/src/service-ai-workflow/files"

    DATA_SERVICE_URL: str | None = "http://localhost:64349"
    MCP_SERVER_URL: str | None = "http://localhost:49312"
    LLM_SERVICE_URL: str | None = "http://localhost:49588"
    CLAIMS_SERVICE_URL: str | None = "http://localhost:49855"
    CHAT_OPENAI_API_KEY: str | None = "DyNzcOKie4tRJ06TuuHnFlgPWBqL0Zj8RVJony4z64QiYqAbeVQLJQQJ99BLAAAAAAAAAAAAINFRAZML3N6h"
    GPT_MODEL_NAME: str | None = "inclusionAI/Qwen3-32B-AWorld"
    STANDARD_CHARGE_INDEX: str = "contract_standard_charges"
    STANDARD_CHARGE_BATCH_SIZE: int = 5
    CONTRACTS_INDEX: str = "truepay_contracts"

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

    # Enable debug mode (Haystack logging, etc.)
    DEBUG: bool = False

    model_config = {"env_file": ".env"}


settings = Settings()

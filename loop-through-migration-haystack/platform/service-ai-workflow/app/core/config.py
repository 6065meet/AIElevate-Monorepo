"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-workflow"
    # Path where CSV files are stored for chargemaster pipelines
    CSV_FILES_VOLUME_PATH: str = "/usr/src/service-ai-workflow/files"

    DATA_SERVICE_URL: str | None = "http://localhost:9000"
    MCP_SERVER_URL: str | None = "http://localhost:7000"
    LLM_SERVICE_URL: str | None = "http://localhost:8000"
    CHAT_OPENAI_API_KEY: str | None = "not-used"
    GPT_MODEL_NAME: str | None = "inclusionAI/Qwen3-32B-AWorld"
    STANDARD_CHARGE_INDEX: str = "contract_standard_charges"

    model_config = {"env_file": ".env"}


settings = Settings()

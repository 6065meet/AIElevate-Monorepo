"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-workflow"

    DATA_SERVICE_URL: str | None = "http://localhost:9000"
    MCP_SERVER_URL: str | None = "http://localhost:7000"
    AKV_VAULT_NAME: str | None = "ailevate-dev-coegja"
    VLLM_API_URL: str = "http://172.176.161.195:9211/v1"
    CHAT_OPENAI_API_KEY: str = ""
    GPT_MODEL_NAME: str = "Qwen/Qwen3-32B"

    model_config = {"env_file": ".env"}


settings = Settings()

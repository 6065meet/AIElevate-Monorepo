"""Configuration settings for the service using Pydantic and environment variables."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    SERVICE_NAME: str = "service-ai-mcp-server"

    TOOLS_SERVICE_URL: str | None = "http://localhost:8008"
    CONNECTIONS_SERVICE_URL: str | None = "http://localhost:8003"
    DATA_SERVICE_URL: str | None = "http://localhost:8001"
    LLM_SERVICE_URL: str = "http://localhost:8006"
    POLICY_BOT_BASE_URL: str = "policybot.example.com"
    POLICY_BOT_GET_POLICY_TEXT_URL: str | None = None
    GPT_TEMPERATURE: float = 0.0
    GPT_MODEL_NAME: str = "inclusionAI/Qwen3-32B-AWorld"
    GPT_MAX_TOKENS: int = 2048
    POLICY_BOT_API_KEY: str | None = "policy-bot-api-key"
    LLM_SERVICE_TIMEOUT: int = 300

    class Config:
        """Pydantic configuration class to specify the environment file."""

        env_file = ".env"


settings = Settings()

"""Configuration settings for the service using Pydantic and environment variables."""

from dotenv import load_dotenv
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    load_dotenv()
    VLLM_API_URL: str = "http://localhost:8000"
    GPT_MODEL_NAME: str = "gpt-4o"
    GPT_TEMPERATURE: float = 0.4
    GPT_MAX_TOKENS: int = 2048
    MODEL_VERSION: str = "2024-05-13"
    MCP_URL: str = "http://localhost:8001/mcp"
    TOOL_CALL_MAX_ITERATIONS: int = 5

    CHAT_OPENAI_API_KEY: str = "openai_key_here"

    class Config:
        """Pydantic configuration class to specify the environment file."""

        env_file = ".env"


settings = Settings()

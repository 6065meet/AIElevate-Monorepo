"""Configuration settings for the service using Pydantic and environment variables."""

from dotenv import load_dotenv
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    load_dotenv()
    VLLM_API_URL: str = "http://172.176.161.195:9211/v1"
    GPT_MODEL_NAME: str = "Qwen/Qwen3-32B"
    GPT_TEMPERATURE: float = 0.0
    GPT_MAX_TOKENS: int = 100000
    MODEL_VERSION: str = "1.0"
    MCP_URL: str = "http://127.0.0.1:8000/mcp"
    TOOL_CALL_MAX_ITERATIONS: int = 5

    CHAT_OPENAI_API_KEY: str = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0ZWFtX2lkIjoidGVuc3RvcnJlbnQiLCJ0b2tlbl9pZCI6ImRlYnVnLXRlc3QifQ.R6Nb6jFoIObPXuGJiV3uRtmEUDjtsKLgNin8rcouASA"

    class Config:
        """Pydantic configuration class to specify the environment file."""

        env_file = ".env"


settings = Settings()

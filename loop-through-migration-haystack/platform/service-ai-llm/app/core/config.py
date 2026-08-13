"""Configuration settings for the service using Pydantic and environment variables."""

from dotenv import load_dotenv
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    SERVICE_NAME: str = "service-ai-llm"

    load_dotenv()
    VLLM_API_URL: str = "http://localhost:8000"
    CHAT_OPENAI_API_KEY: str = "openai_key_here"
    GPT_MODEL_NAME: str = "inclusionAI/Qwen3-32B-AWorld"
    UPSTREAM_TIMEOUT: int = 300  # 5 minutes

    class Config:
        """Pydantic configuration class to specify the environment file."""

        env_file = ".env"


settings = Settings()
